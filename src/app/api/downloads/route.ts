import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import type { DownloadItem } from '@shared/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/downloads — list completed/failed downloads (newest first)
export async function GET() {
  const rows = await db.download.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
  const items: DownloadItem[] = rows.map((r) => {
    // Use stored format if available, otherwise derive from file extension.
    const storedFormat = r.format || ''
    const ext = storedFormat || r.pdfPath.toLowerCase().split('.').pop() || 'pdf'
    const format: 'pdf' | 'cbz' | 'zip' =
      ext === 'cbz' ? 'cbz' : ext === 'zip' ? 'zip' : ext === 'batch_zip' ? 'zip' : 'pdf'
    return {
      id: r.id,
      mangaTitle: r.mangaTitle,
      mangaUrl: r.mangaUrl,
      coverUrl: r.coverUrl,
      chapterTitle: r.chapterTitle,
      chapterNumber: r.chapterNumber,
      fileSizeBytes: r.fileSizeBytes.toString(),
      imageCount: r.imageCount,
      quality: r.quality,
      durationMs: r.durationMs,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      format,
    }
  })
  return NextResponse.json({ items })
}

// DELETE /api/downloads — delete all download records (and their PDF files)
export async function DELETE() {
  const rows = await db.download.findMany({ select: { id: true, pdfPath: true } })
  const fs = await import('fs/promises')
  await Promise.all(
    rows.map(async (r) => {
      try {
        await fs.unlink(r.pdfPath)
      } catch {}
    }),
  )
  await db.download.deleteMany({})
  return NextResponse.json({ ok: true, deleted: rows.length })
}
