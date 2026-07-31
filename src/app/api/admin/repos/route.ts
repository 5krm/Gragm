import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { db } from '@/lib/db'
import type { RepoConfigRow } from '@/lib/admin/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/admin/repos — list all configured repos
export async function GET() {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const rows = await db.repoConfig.findMany({ orderBy: { createdAt: 'desc' } })
  const items: RepoConfigRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    indexUrl: r.indexUrl,
    language: r.language,
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }))
  return NextResponse.json({ items })
}

// POST /api/admin/repos — create a new repo
export async function POST(req: Request) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const name = String(body?.name ?? '').trim()
  const indexUrl = String(body?.indexUrl ?? '').trim()
  if (!name || !indexUrl) {
    return NextResponse.json({ error: 'Name and index URL are required' }, { status: 400 })
  }
  const r = await db.repoConfig.create({
    data: {
      name,
      indexUrl,
      language: String(body?.language ?? 'all'),
      isActive: body?.isActive !== false,
    },
  })
  return NextResponse.json({ ok: true, id: r.id })
}
