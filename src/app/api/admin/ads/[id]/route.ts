import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { db } from '@/lib/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

// PUT /api/admin/ads/[id] — update an ad
export async function PUT(req: Request, { params }: Ctx) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const data: Record<string, unknown> = {}
  if (typeof body?.name === 'string') data.name = String(body.name).trim()
  if (typeof body?.content === 'string') data.content = String(body.content)
  if (typeof body?.placement === 'string') data.placement = String(body.placement)
  if (body?.position !== undefined) data.position = Number(body.position) || 0
  if (body?.providerId !== undefined) {
    data.providerId = body.providerId ? String(body.providerId) : null
  }
  if (typeof body?.isActive === 'boolean') data.isActive = body.isActive
  if (body?.startsAt !== undefined) {
    data.startsAt = body.startsAt ? new Date(body.startsAt) : null
  }
  if (body?.endsAt !== undefined) {
    data.endsAt = body.endsAt ? new Date(body.endsAt) : null
  }
  try {
    await db.ad.update({ where: { id }, data })
  } catch {
    return NextResponse.json({ error: 'Ad not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}

// DELETE /api/admin/ads/[id] — delete an ad
export async function DELETE(_req: Request, { params }: Ctx) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  try {
    await db.ad.delete({ where: { id } })
  } catch {
    return NextResponse.json({ error: 'Ad not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
