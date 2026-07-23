import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { db } from '@/lib/db'
import type { LanguageConfigRow } from '@/lib/admin/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/admin/languages — list all configured languages
export async function GET() {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const rows = await db.languageConfig.findMany({ orderBy: { name: 'asc' } })
  const items: LanguageConfigRow[] = rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    flag: r.flag,
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }))
  return NextResponse.json({ items })
}

// POST /api/admin/languages — create a new language
export async function POST(req: Request) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const code = String(body?.code ?? '').trim().toLowerCase()
  const name = String(body?.name ?? '').trim()
  if (!code || !name) {
    return NextResponse.json({ error: 'Code and name are required' }, { status: 400 })
  }
  try {
    const r = await db.languageConfig.create({
      data: {
        code,
        name,
        flag: body?.flag ? String(body.flag) : null,
        isActive: body?.isActive !== false,
      },
    })
    return NextResponse.json({ ok: true, id: r.id })
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.includes('Unique')) {
      return NextResponse.json({ error: 'A language with that code already exists' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Failed to create language' }, { status: 500 })
  }
}
