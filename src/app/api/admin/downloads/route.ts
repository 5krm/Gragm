import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { db } from '@/lib/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/admin/downloads — list all downloads (admin view, newest first, max 500)
export async function GET() {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const rows = await db.download.findMany({
    orderBy: { createdAt: 'desc' },
    take: 500,
  })
  const items = rows.map((r) => ({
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
    format: r.format,
    pdfPath: r.pdfPath,
    createdAt: r.createdAt.toISOString(),
  }))
  return NextResponse.json({ items })
}

// DELETE /api/admin/downloads — delete a single download by id (?id=...) or all
export async function DELETE(req: Request) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const url = new URL(req.url)
  const id = url.searchParams.get('id')
  const fs = await import('fs/promises')
  if (id) {
    const row = await db.download.findUnique({ where: { id } })
    if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    try { await fs.unlink(row.pdfPath) } catch {}
    await db.download.delete({ where: { id } })
    return NextResponse.json({ ok: true, deleted: 1 })
  }
  // No id → delete all
  const rows = await db.download.findMany({ select: { id: true, pdfPath: true } })
  await Promise.all(
    rows.map(async (r) => {
      try { await fs.unlink(r.pdfPath) } catch {}
    }),
  )
  await db.download.deleteMany({})
  return NextResponse.json({ ok: true, deleted: rows.length })
}
