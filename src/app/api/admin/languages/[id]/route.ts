import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { db } from '@/lib/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

// PUT /api/admin/languages/[id]
export async function PUT(req: Request, { params }: Ctx) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const data: Record<string, unknown> = {}
  if (typeof body?.code === 'string') data.code = String(body.code).trim().toLowerCase()
  if (typeof body?.name === 'string') data.name = String(body.name).trim()
  if (body?.flag !== undefined) data.flag = body.flag ? String(body.flag) : null
  if (typeof body?.isActive === 'boolean') data.isActive = body.isActive
  try {
    await db.languageConfig.update({ where: { id }, data })
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.includes('Unique')) {
      return NextResponse.json({ error: 'A language with that code already exists' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Language not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}

// DELETE /api/admin/languages/[id]
export async function DELETE(_req: Request, { params }: Ctx) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  try {
    await db.languageConfig.delete({ where: { id } })
  } catch {
    return NextResponse.json({ error: 'Language not found' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
