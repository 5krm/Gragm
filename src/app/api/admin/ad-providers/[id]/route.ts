import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { db } from '@/lib/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

// PUT /api/admin/ad-providers/[id]
export async function PUT(req: Request, { params }: Ctx) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const data: Record<string, unknown> = {}
  if (typeof body?.name === 'string') data.name = String(body.name).trim()
  if (typeof body?.type === 'string') data.type = String(body.type)
  if (body?.scriptUrl !== undefined) data.scriptUrl = body.scriptUrl ? String(body.scriptUrl) : null
  if (body?.headScript !== undefined) data.headScript = body.headScript ? String(body.headScript) : null
  if (body?.clientId !== undefined) data.clientId = body.clientId ? String(body.clientId) : null
  if (typeof body?.isActive === 'boolean') data.isActive = body.isActive
  try {
    await db.adProvider.update({ where: { id }, data })
  } catch {
    return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}

// DELETE /api/admin/ad-providers/[id]
export async function DELETE(_req: Request, { params }: Ctx) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  try {
    await db.adProvider.delete({ where: { id } })
  } catch {
    return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
