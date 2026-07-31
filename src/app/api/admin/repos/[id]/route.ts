import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { db } from '@/lib/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

// PUT /api/admin/repos/[id]
export async function PUT(req: Request, { params }: Ctx) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const data: Record<string, unknown> = {}
  if (typeof body?.name === 'string') data.name = String(body.name).trim()
  if (typeof body?.indexUrl === 'string') data.indexUrl = String(body.indexUrl).trim()
  if (typeof body?.language === 'string') data.language = String(body.language)
  if (typeof body?.isActive === 'boolean') data.isActive = body.isActive
  try {
    await db.repoConfig.update({ where: { id }, data })
  } catch {
    return NextResponse.json({ error: 'Repo not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}

// DELETE /api/admin/repos/[id]
export async function DELETE(_req: Request, { params }: Ctx) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  try {
    await db.repoConfig.delete({ where: { id } })
  } catch {
    return NextResponse.json({ error: 'Repo not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
