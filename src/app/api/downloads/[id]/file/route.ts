import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import fs from 'fs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/downloads/[id]/file — stream the PDF file as an attachment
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

  const stream = fs.createReadStream(row.pdfPath)
  const filename = encodeURIComponent(
    `${row.mangaTitle} - ${row.chapterTitle}.pdf`.replace(/[<>:"/\\|?*]/g, ''),
  )
  return new NextResponse(stream as any, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(stat.size),
      'Content-Disposition': `attachment; filename="${filename}"; filename*=UTF-8''${filename}`,
      'Cache-Control': 'no-store',
    },
  })
}
