import { createServer } from 'http'
import { Server } from 'socket.io'
import path from 'path'
import fs from 'fs/promises'
import { existsSync } from 'fs'
import sharp from 'sharp'
import { PDFDocument } from 'pdf-lib'
import { zipSync } from 'fflate'
import { PrismaClient } from '@prisma/client'
import { getChapterImages, BROWSER_HEADERS, isMangaDexUrl, getMangaDexChapterImages } from '../../src/shared/mangaParser'
import { getDemoChapterImages } from '../../src/shared/demoData'
import type { StartDownloadPayload, DownloadEvent, BypassSession } from '../../src/shared/types'

const PORT = 3003
const DOWNLOAD_DIR = path.resolve(process.cwd(), 'download')

const db = new PrismaClient()

const httpServer = createServer()
const io = new Server(httpServer, {
  path: '/',
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingTimeout: 60000,
  pingInterval: 25000,
  maxHttpBufferSize: 5 * 1024 * 1024,
})

// Ensure the download directory exists.
await fs.mkdir(DOWNLOAD_DIR, { recursive: true })

interface JobState {
  cancelled: boolean
  active: boolean
}

const jobs = new Map<string, JobState>()

function emit(event: DownloadEvent) {
  io.emit('download:event', event)
}

function log(
  level: 'info' | 'warn' | 'error' | 'success',
  message: string,
) {
  console.log(`[${level}] ${message}`)
  emit({ type: 'log', level, message })
}

/** Fetch raw image bytes with browser headers + chapter referer.
 *  If a BypassSession is supplied (Cloudflare bypass), its cookies + UA are
 *  reused so the request isn't blocked by Cloudflare again. */
async function fetchImageBytes(
  url: string,
  referer: string,
  session: BypassSession | undefined,
  timeoutMs = 20000,
): Promise<Buffer | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const headers: Record<string, string> = {
      ...BROWSER_HEADERS,
      Referer: referer,
      'Sec-Fetch-Site': 'cross-site',
    }
    // MangaDex's image CDN (uploads.mangadex.org) rejects requests without a
    // mangadex.org Referer — override whatever the caller passed so we always
    // send the right one for those hosts.
    try {
      const u = new URL(url)
      if (u.hostname === 'uploads.mangadex.org' || u.hostname.endsWith('.mangadex.org')) {
        headers['Referer'] = 'https://mangadex.org/'
      }
    } catch {
      // ignore malformed URL — fall through with the caller-supplied Referer
    }
    if (session) {
      if (session.userAgent) headers['User-Agent'] = session.userAgent
      const cookieStr = session.cookies.map((c) => `${c.name}=${c.value}`).join('; ')
      if (cookieStr) headers['Cookie'] = cookieStr
    }
    const res = await fetch(url, {
      headers,
      redirect: 'follow',
      signal: controller.signal,
    })
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    return buf
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Download + validate a single image.
 * Mirrors the Python filter: skip images smaller than 500px and nearly-square
 * images (likely logos / covers).
 * Returns a JPEG buffer suitable for pdf-lib, or null if filtered / failed.
 */
async function processImage(
  url: string,
  referer: string,
  quality: number,
  session: BypassSession | undefined,
): Promise<Buffer | null> {
  const raw = await fetchImageBytes(url, referer, session)
  if (!raw || raw.length < 1024) return null
  try {
    const meta = await sharp(raw).metadata()
    const width = meta.width || 0
    const height = meta.height || 0
    if (width < 500 || height < 500) return null
    const ratio = height / width
    if (ratio > 0.85 && ratio < 1.15) return null // nearly square => likely a logo

    // Convert to JPEG (handles webp / png / gif frame) at the requested quality.
    const jpeg = await sharp(raw, { animated: false })
      .rotate() // honor EXIF orientation
      .flatten({ background: '#ffffff' })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer()
    if (jpeg.length < 1024) return null
    return jpeg
  } catch {
    return null
  }
}

/** Run async tasks with a concurrency cap. Returns results preserving order. */
async function pool<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
  onProgress?: (done: number, failed: number) => void,
): Promise<(R | null)[]> {
  const results: (R | null)[] = new Array(items.length).fill(null)
  let cursor = 0
  let done = 0
  let failed = 0
  const n = Math.max(1, Math.min(limit, items.length))

  async function run(): Promise<void> {
    while (cursor < items.length) {
      const i = cursor++
      try {
        results[i] = await worker(items[i], i)
        if (results[i] === null || results[i] === undefined) failed++
      } catch {
        results[i] = null
        failed++
      }
      done++
      onProgress?.(done, failed)
    }
  }

  await Promise.all(Array.from({ length: n }, () => run()))
  return results
}

function safeFileName(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 120)
    .trim()
}

/** Output format for a chapter pack. */
type PackFormat = 'pdf' | 'cbz' | 'zip'

/** Normalize the payload format string into a known PackFormat.
 *  Defaults to 'pdf' for missing / unknown values (keeps backward compat
 *  when the UI doesn't send a format). Treats legacy 'images' as 'zip'. */
function normalizeFormat(f: string | undefined): PackFormat {
  if (f === 'cbz') return 'cbz'
  if (f === 'zip' || f === 'images') return 'zip'
  return 'pdf'
}

/** Pack an ordered list of JPEG buffers into a single output file.
 *
 *  - pdf: a single PDF document with one page per image (existing behavior).
 *  - cbz: a ZIP file (renamed .cbz) with pages named 0001.jpg, 0002.jpg, …
 *  - zip: identical to cbz but with a .zip extension.
 *
 *  Returns the packed bytes and the file extension to use. */
async function packImages(
  format: PackFormat,
  buffers: Buffer[],
  metadata: { title: string; author: string; subject?: string; creator?: string },
): Promise<{ bytes: Uint8Array; ext: 'pdf' | 'cbz' | 'zip' }> {
  if (format === 'pdf') {
    const pdf = await PDFDocument.create()
    pdf.setTitle(metadata.title)
    pdf.setAuthor(metadata.author)
    pdf.setSubject(metadata.subject || 'Manga chapter download')
    pdf.setCreator(metadata.creator || 'MangaGrabber — Hybrid Fast Downloader')
    pdf.setCreationDate(new Date())
    for (const jpeg of buffers) {
      const img = await pdf.embedJpg(jpeg)
      const page = pdf.addPage([img.width, img.height])
      page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
    }
    const bytes = await pdf.save()
    return { bytes, ext: 'pdf' }
  }

  // cbz / zip — pack as a ZIP with 4-digit zero-padded JPEG names.
  const files: Record<string, Uint8Array> = {}
  buffers.forEach((buf, i) => {
    const name = `${String(i + 1).padStart(4, '0')}.jpg`
    // fflate wants Uint8Array; Buffer is a Uint8Array subclass. Wrap the
    // underlying ArrayBuffer so we don't copy unless necessary.
    files[name] = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
  })
  const bytes = zipSync(files, { level: 6 })
  return { bytes, ext: format }
}

async function downloadChapter(
  payload: StartDownloadPayload,
  chapter: { url: string; title: string; number: number },
  index: number,
  total: number,
  state: JobState,
): Promise<{ ok: boolean; downloadId?: string; pdfPath?: string; imageCount?: number }> {
  if (state.cancelled) return { ok: false }

  log('info', `Chapter ${index + 1}/${total}: "${chapter.title}" — resolving pages…`)
  let images: string[]
  try {
    if (payload.mangaUrl.startsWith('demo://')) {
      // Demo mode: chapter.url already points at a placeholder image; expand to a few pages.
      images = getDemoChapterImages(chapter.number, 6)
    } else if (isMangaDexUrl(payload.mangaUrl)) {
      // MangaDex: chapter.url is the at-home server endpoint
      // (https://api.mangadex.org/at-home/server/{chapterId}); resolve it to a
      // list of full-quality image URLs.
      images = await getMangaDexChapterImages(chapter.url)
    } else {
      // Reuse the bypass session (cookies + UA) so Cloudflare doesn't block chapter pages.
      images = await getChapterImages(chapter.url, payload.mangaUrl, payload.session)
    }
  } catch (e: any) {
    log('error', `Failed to read chapter "${chapter.title}": ${e?.message || e}`)
    emit({
      type: 'chapter-failed',
      index,
      total,
      chapterTitle: chapter.title,
      error: e?.message || String(e),
    })
    return { ok: false }
  }

  if (!images.length) {
    log('warn', `No readable images for "${chapter.title}" (Cloudflare or unsupported layout).`)
    emit({
      type: 'chapter-failed',
      index,
      total,
      chapterTitle: chapter.title,
      error: 'No images found',
    })
    return { ok: false }
  }

  emit({
    type: 'chapter-start',
    index,
    total,
    chapterTitle: chapter.title,
    chapterNumber: chapter.number,
    imageCount: images.length,
  })
  log('info', `Downloading ${images.length} pages from "${chapter.title}" (${payload.workers} workers)…`)

  const startedAt = Date.now()
  const buffers = await pool(
    images,
    payload.workers,
    (url) => processImage(url, chapter.url, payload.quality, payload.session),
    (doneN, failedN) => {
      if (state.cancelled) return
      emit({
        type: 'image-progress',
        index,
        total: images.length,
        downloaded: doneN,
        failed: failedN,
        chapterTitle: chapter.title,
      })
    },
  )

  if (state.cancelled) return { ok: false }

  const valid = buffers.filter((b): b is Buffer => !!b && b.length > 0)
  if (!valid.length) {
    log('error', `All image downloads failed for "${chapter.title}".`)
    emit({
      type: 'chapter-failed',
      index,
      total,
      chapterTitle: chapter.title,
      error: 'All downloads failed',
    })
    return { ok: false }
  }

  // Build the output file (PDF / CBZ / ZIP).
  try {
    const format = normalizeFormat(payload.format as string | undefined)
    // Use pdfMetadata from payload if provided, otherwise fall back to defaults
    const pdfMeta = payload.pdfMetadata || {}
    const { bytes, ext } = await packImages(format, valid, {
      title: pdfMeta.title || `${payload.mangaTitle} - ${chapter.title}`,
      author: pdfMeta.author || payload.mangaTitle,
      subject: pdfMeta.subject,
      creator: pdfMeta.creator,
    })

    const fileBase = `Chapter_${chapter.number}`
    const mangaSlug = safeFileName(payload.mangaTitle)
    const outDir = path.join(DOWNLOAD_DIR, mangaSlug)
    await fs.mkdir(outDir, { recursive: true })
    const pdfPath = path.join(outDir, `${fileBase}.${ext}`)

    // Deduplication: if the same chapter was previously downloaded, delete the
    // old file and DB record so we don't accumulate Chapter_1.pdf,
    // Chapter_1_1.pdf, Chapter_1_2.pdf… We overwrite the canonical filename
    // and replace the DB row, keeping the most recent download.
    try {
      const existing = await db.download.findFirst({
        where: {
          mangaUrl: payload.mangaUrl,
          chapterNumber: chapter.number,
          format: ext,
        },
        orderBy: { createdAt: 'desc' },
      })
      if (existing) {
        // Delete the previous file (if it exists on disk) and the DB row.
        if (existing.pdfPath && existsSync(existing.pdfPath)) {
          await fs.unlink(existing.pdfPath).catch(() => {})
        }
        await db.download.delete({ where: { id: existing.id } }).catch(() => {})
        log('info', `Replaced previous download for "${chapter.title}" (dedup).`)
      }
    } catch (dedupErr: any) {
      // Don't fail the whole download if dedup lookup fails — just log it.
      log('warn', `Dedup check failed for "${chapter.title}": ${dedupErr?.message || dedupErr}`)
    }

    await fs.writeFile(pdfPath, bytes)

    const durationMs = Date.now() - startedAt
    const fileSizeBytes = bytes.byteLength

    // Persist a Download record. The `pdfPath` field is reused for all formats
    // (CBZ/ZIP too) — keeps the Prisma schema stable.
    const mangaRow = await db.manga.findUnique({ where: { url: payload.mangaUrl } })
    const row = await db.download.create({
      data: {
        mangaId: mangaRow?.id ?? null,
        mangaTitle: payload.mangaTitle,
        mangaUrl: payload.mangaUrl,
        coverUrl: payload.coverUrl ?? mangaRow?.coverUrl ?? null,
        chapterTitle: chapter.title,
        chapterNumber: chapter.number,
        pdfPath,
        fileSizeBytes: BigInt(fileSizeBytes),
        imageCount: valid.length,
        quality: payload.quality,
        durationMs,
        status: 'completed',
        format: ext,
      },
    })

    const sizeMb = (fileSizeBytes / (1024 * 1024)).toFixed(2)
    const speed = (valid.length / (durationMs / 1000)).toFixed(1)
    log('success', `✓ "${chapter.title}" → ${fileBase}.${ext} (${sizeMb}MB, ${valid.length} pages, ${speed} img/s)`)

    emit({
      type: 'chapter-complete',
      index,
      total,
      chapterTitle: chapter.title,
      chapterNumber: chapter.number,
      imageCount: valid.length,
      fileSizeBytes,
      durationMs,
      pdfPath,
      downloadId: row.id,
    })
    return { ok: true, downloadId: row.id, pdfPath, imageCount: valid.length }
  } catch (e: any) {
    log('error', `Pack failed for "${chapter.title}": ${e?.message || e}`)
    emit({
      type: 'chapter-failed',
      index,
      total,
      chapterTitle: chapter.title,
      error: e?.message || String(e),
    })
    return { ok: false }
  }
}

async function runJob(jobId: string, payload: StartDownloadPayload) {
  const state: JobState = { cancelled: false, active: true }
  jobs.set(jobId, state)

  const chapters = payload.chapters
  const total = chapters.length
  const format = normalizeFormat(payload.format as string | undefined)
  emit({ type: 'queue', total })
  log('info', `🚀 Starting download: "${payload.mangaTitle}" — ${total} chapter(s), format=${format.toUpperCase()}, quality=${payload.quality}, workers=${payload.workers}`)

  // Announce the bypass session so the user sees it in the live log.
  if (payload.session) {
    const cookieCount = payload.session.cookies?.length || 0
    const hasCf = payload.session.cookies?.some((c) => c.name === 'cf_clearance')
    if (cookieCount > 0) {
      emit({
        type: 'bypass',
        stage: 'reusing',
        message: hasCf
          ? `Reusing Cloudflare bypass session (${cookieCount} cookies, cf_clearance ✓) — fast HTTP enabled.`
          : `Reusing browser session (${cookieCount} cookies, UA=${payload.session.userAgent.slice(0, 40)}…).`,
      })
      log('info', hasCf
        ? `🔐 Bypass session active: ${cookieCount} cookies incl. cf_clearance. Downloads will use fast HTTP.`
        : `🔐 Bypass session active: ${cookieCount} cookies.`)
    }
  }

  const startedAt = Date.now()
  let success = 0
  let failed = 0
  let totalImages = 0

  for (let i = 0; i < total; i++) {
    if (state.cancelled) {
      log('warn', 'Download cancelled by user.')
      break
    }
    const res = await downloadChapter(payload, chapters[i], i, total, state)
    if (res.ok) {
      success++
      // Track total images processed (returned from downloadChapter).
      if (res.imageCount) totalImages += res.imageCount
    } else {
      failed++
    }
  }

  // Compute total duration NOW so the batch ZIP block (which may run below)
  // and the final emit() both have access to it. (Previously this was declared
  // after the batch ZIP block, which caused a Temporal Dead Zone ReferenceError
  // when batchZip was enabled — silently swallowed by the try/catch.)
  const durationMs = Date.now() - startedAt

  // Batch ZIP: if requested, pack all completed chapter files into one archive.
  if (payload.batchZip && success > 0) {
    try {
      log('info', `Packing ${success} chapters into a single ZIP archive…`)
      const mangaSlug = safeFileName(payload.mangaTitle)
      const chapterDir = path.join(DOWNLOAD_DIR, mangaSlug)
      const batchFiles: Record<string, Uint8Array> = {}

      // Collect all completed chapter files
      const completedRows = await db.download.findMany({
        where: { mangaUrl: payload.mangaUrl, status: 'completed' },
        orderBy: { chapterNumber: 'asc' },
      })
      for (const row of completedRows) {
        if (!row.pdfPath || !existsSync(row.pdfPath)) continue
        const fileBuf = await fs.readFile(row.pdfPath)
        const ext = path.extname(row.pdfPath).slice(1) // pdf, cbz, zip
        const name = `${safeFileName(row.chapterTitle)}.${ext}`
        batchFiles[name] = new Uint8Array(fileBuf.buffer, fileBuf.byteOffset, fileBuf.byteLength)
      }

      if (Object.keys(batchFiles).length > 0) {
        const batchBytes = zipSync(batchFiles, { level: 6 })
        const batchName = `${mangaSlug}_all_chapters.zip`
        const batchPath = path.join(DOWNLOAD_DIR, batchName)
        await fs.writeFile(batchPath, batchBytes)

        const batchSizeMB = (batchBytes.byteLength / (1024 * 1024)).toFixed(2)
        log('success', `✓ Batch ZIP created: ${batchName} (${batchSizeMB}MB, ${Object.keys(batchFiles).length} chapters)`)

        // Dedup: remove any previous batch_zip record for this manga before
        // creating a new one (so re-downloading with batchZip doesn't pile up
        // multiple batch archives in the library).
        await db.download.deleteMany({
          where: { mangaUrl: payload.mangaUrl, format: 'batch_zip' },
        }).catch(() => {})

        // Create a download record for the batch ZIP
        await db.download.create({
          data: {
            mangaTitle: payload.mangaTitle,
            mangaUrl: payload.mangaUrl,
            coverUrl: payload.coverUrl ?? null,
            chapterTitle: 'All chapters (batch)',
            chapterNumber: 0,
            pdfPath: batchPath,
            fileSizeBytes: BigInt(batchBytes.byteLength),
            imageCount: totalImages,
            quality: payload.quality,
            durationMs,
            status: 'completed',
            format: 'batch_zip',
          },
        })
      }
    } catch (e: any) {
      log('error', `Batch ZIP creation failed: ${e?.message || e}`)
    }
  }

  const avgSpeed = durationMs > 0 ? totalImages / (durationMs / 1000) : 0
  emit({
    type: 'complete',
    total,
    success,
    failed,
    durationMs,
    totalImages,
    avgSpeed,
  })
  log(
    success ? 'success' : 'error',
    `🏁 Finished: ${success} ok / ${failed} failed in ${(durationMs / 1000).toFixed(1)}s`,
  )

  state.active = false
  jobs.delete(jobId)
}

io.on('connection', (socket) => {
  console.log(`[downloader] client connected: ${socket.id}`)

  socket.on('start-download', (payload: StartDownloadPayload) => {
    const jobId = socket.id + ':' + Date.now()
    if (!payload?.mangaUrl || !Array.isArray(payload.chapters) || !payload.chapters.length) {
      emit({ type: 'log', level: 'error', message: 'Invalid download payload.' })
      return
    }
    runJob(jobId, payload).catch((e) => {
      log('error', `Job crashed: ${e?.message || e}`)
    })
    socket.emit('download:accepted', { jobId })
  })

  socket.on('cancel-download', () => {
    for (const [, state] of jobs) {
      state.cancelled = true
    }
    log('warn', 'Cancel requested — will stop after the current image batch.')
  })

  // Lightweight ping so the UI can confirm the service is alive.
  socket.on('ping-service', () => {
    socket.emit('pong-service', { ok: true, t: Date.now() })
  })

  socket.on('disconnect', () => {
    console.log(`[downloader] client disconnected: ${socket.id}`)
  })
})

httpServer.listen(PORT, () => {
  console.log(`[downloader] socket.io service listening on port ${PORT}`)
})

process.on('SIGTERM', () => {
  httpServer.close(() => process.exit(0))
})
process.on('SIGINT', () => {
  httpServer.close(() => process.exit(0))
})
