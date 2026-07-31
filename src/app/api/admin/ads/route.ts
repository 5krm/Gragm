import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { db } from '@/lib/db'
import type { AdProviderRow, AdRow } from '@/lib/admin/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/admin/ads — list all ads (with provider name)
export async function GET() {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const rows = await db.ad.findMany({
    include: { provider: { select: { name: true } } },
    orderBy: [{ placement: 'asc' }, { position: 'asc' }, { createdAt: 'desc' }],
  })
  const items: AdRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    providerId: r.providerId,
    providerName: r.provider?.name ?? null,
    placement: r.placement,
    position: r.position,
    content: r.content,
    isActive: r.isActive,
    startsAt: r.startsAt ? r.startsAt.toISOString() : null,
    endsAt: r.endsAt ? r.endsAt.toISOString() : null,
    impressions: r.impressions,
    clicks: r.clicks,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }))
  return NextResponse.json({ items })
}

// POST /api/admin/ads — create a new ad
export async function POST(req: Request) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const name = String(body?.name ?? '').trim()
  const content = String(body?.content ?? '').trim()
  if (!name || !content) {
    return NextResponse.json({ error: 'Name and content are required' }, { status: 400 })
  }
  const ad = await db.ad.create({
    data: {
      name,
      content,
      placement: String(body?.placement ?? 'home-top'),
      position: Number(body?.position ?? 0) || 0,
      providerId: body?.providerId ? String(body.providerId) : null,
      isActive: body?.isActive !== false,
      startsAt: body?.startsAt ? new Date(body.startsAt) : null,
      endsAt: body?.endsAt ? new Date(body.endsAt) : null,
    },
  })
  return NextResponse.json({ ok: true, id: ad.id })
}
