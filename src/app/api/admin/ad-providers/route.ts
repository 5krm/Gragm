import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { db } from '@/lib/db'
import type { AdProviderRow } from '@/lib/admin/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/admin/ad-providers — list all ad providers
export async function GET() {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const rows = await db.adProvider.findMany({
    orderBy: { createdAt: 'desc' },
  })
  const items: AdProviderRow[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    scriptUrl: r.scriptUrl,
    headScript: r.headScript,
    clientId: r.clientId,
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }))
  return NextResponse.json({ items })
}

// POST /api/admin/ad-providers — create a new ad provider
export async function POST(req: Request) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const name = String(body?.name ?? '').trim()
  if (!name) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 })
  }
  const p = await db.adProvider.create({
    data: {
      name,
      type: String(body?.type ?? 'custom'),
      scriptUrl: body?.scriptUrl ? String(body.scriptUrl) : null,
      headScript: body?.headScript ? String(body.headScript) : null,
      clientId: body?.clientId ? String(body.clientId) : null,
      isActive: body?.isActive !== false,
    },
  })
  return NextResponse.json({ ok: true, id: p.id })
}
