import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import { unzipSync } from 'fflate'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Extract embedded JPEG streams from a PDF buffer.
 *
 * PDFs store JPEGs as DCTDecode streams. We scan for JPEG SOI (FF D8 FF) and
 * EOI (FF D9) markers in the binary blob. This is a lightweight approach that
 * works for our downloader-generated PDFs (one full-page JPEG per page) without
 * pulling in a full PDF renderer.
 *
 * Returns an ordered array of Buffers (one per page).
 */
function extractJpegsFromPdf(buffer: Buffer): Buffer[] {
  const jpegs: Buffer[] = []
  const SOI = Buffer.from([0xff, 0xd8, 0xff])
  const EOI = Buffer.from([0xff, 0xd9])
  let i = 0
  while (i < buffer.length - 4) {
    const soi = buffer.indexOf(SOI, i)
    if (soi === -1) break
    const eoi = buffer.indexOf(EOI, soi + 3)
    if (eoi === -1) break
    const jpg = buffer.subarray(soi, eoi + 2)
    // Sanity: only accept if it looks like a real JPEG (>2KB, has JFIF/Exif/Quant marker)
    if (jpg.length > 2000 && (jpg[3] === 0xe0 || jpg[3] === 0xe1 || jpg[3] === 0xdb)) {
      jpegs.push(Buffer.from(jpg))
    }
    i = eoi + 2
  }
  return jpegs
}

/**
 * Extract JPEG entries from a CBZ/ZIP archive. Returns an ordered array of
 * Buffers (sorted by filename so pages come out in the right order).
 */
function extractJpegsFromZip(buffer: Buffer): Buffer[] {
  const files = unzipSync(buffer)
  const entries = Object.entries(files)
    .filter(([name]) => /\.(jpe?g)$/i.test(name))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
  return entries.map(([, buf]) => Buffer.from(buf))
}

/**
 * GET /api/downloads/[id]/pages?page=N&size=thumb|full
 *
 * Returns a single page as a JPEG image (HTTP 200, image/jpeg). Defaults to a
 * 240px-wide thumbnail; pass size=full for the original embedded JPEG.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const url = new URL(req.url)
  const pageParam = url.searchParams.get('page')
  const size = url.searchParams.get('size') === 'full' ? 'full' : 'thumb'
  const pageIdx = pageParam ? Math.max(0, parseInt(pageParam, 10) - 1) : 0

  const row = await db.download.findUnique({ where: { id } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!row.pdfPath || !fs.existsSync(row.pdfPath)) {
    return NextResponse.json({ error: 'File missing on disk' }, { status: 410 })
  }

  const fileBuf = await fs.promises.readFile(row.pdfPath)
  const ext = path.extname(row.pdfPath).toLowerCase().replace(/^\./, '')
  let pages: Buffer[] = []
  try {
    if (ext === 'pdf') {
      pages = extractJpegsFromPdf(fileBuf)
    } else if (ext === 'cbz' || ext === 'zip') {
      pages = extractJpegsFromZip(fileBuf)
    }
  } catch (e: any) {
    return NextResponse.json({ error: 'Failed to extract pages: ' + (e?.message || e) }, { status: 500 })
  }

  if (!pages.length) {
    return NextResponse.json({ error: 'No extractable pages in this file' }, { status: 422 })
  }
  if (pageIdx >= pages.length) {
    return NextResponse.json({ error: 'Page index out of range' }, { status: 404 })
  }

  let outBuf: Buffer
  if (size === 'full') {
    outBuf = pages[pageIdx]
  } else {
    // Thumbnail: 240px wide, preserve aspect ratio, JPEG quality 75.
    outBuf = await sharp(pages[pageIdx])
      .resize({ width: 240, withoutEnlargement: true })
      .jpeg({ quality: 75, mozjpeg: true })
      .toBuffer()
  }

  return new NextResponse(outBuf as any, {
    status: 200,
    headers: {
      'Content-Type': 'image/jpeg',
      'Content-Length': String(outBuf.length),
      'Cache-Control': 'public, max-age=86400, immutable',
      'X-Page-Count': String(pages.length),
      'X-Page-Index': String(pageIdx + 1),
    },
  })
}
