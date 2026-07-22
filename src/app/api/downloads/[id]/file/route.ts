import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import fs from 'fs'
import path from 'path'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/downloads/[id]/file — stream the file (PDF/CBZ/ZIP) as an attachment
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const row = await db.download.findUnique({ where: { id } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  let stat: fs.Stats
  try {
    stat = await fs.promises.stat(row.pdfPath)
  } catch {
    return NextResponse.json({ error: 'File missing on disk' }, { status: 410 })
  }

  // Detect the actual file extension from the stored path so we serve the
  // correct Content-Type and filename regardless of format.
  const ext = path.extname(row.pdfPath).toLowerCase().replace(/^\./, '') || 'pdf'
  const contentType =
    ext === 'pdf'
      ? 'application/pdf'
      : ext === 'cbz'
        ? 'application/vnd.comicbook+zip'
        : ext === 'zip'
          ? 'application/zip'
          : 'application/octet-stream'
  const baseName = `${row.mangaTitle} - ${row.chapterTitle}`.replace(/[<>:"/\\|?*]/g, '')
  const filename = encodeURIComponent(`${baseName}.${ext}`)

  const stream = fs.createReadStream(row.pdfPath)
  return new NextResponse(stream as any, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(stat.size),
      'Content-Disposition': `attachment; filename="${filename}"; filename*=UTF-8''${filename}`,
      'Cache-Control': 'no-store',
    },
  })
}
