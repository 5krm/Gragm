import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import type { MangaHistoryItem } from '@shared/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/manga/history — list recent manga (most recently accessed first)
export async function GET() {
  const rows = await db.manga.findMany({
    orderBy: { lastAccessed: 'desc' },
    take: 30,
  })
  const items: MangaHistoryItem[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    url: r.url,
    coverUrl: r.coverUrl,
    site: r.site,
    chapterCount: r.chapterCount,
    lastAccessed: r.lastAccessed.toISOString(),
  }))
  return NextResponse.json({ items })
}

// DELETE /api/manga/history — clear all history
export async function DELETE() {
  await db.manga.deleteMany({})
  return NextResponse.json({ ok: true })
}
