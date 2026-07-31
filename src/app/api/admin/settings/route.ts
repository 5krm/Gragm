import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { getAllSettings, setSettings, bustCache } from '@/lib/admin/settings'
import { DEFAULT_SETTINGS, SETTING_KEYS } from '@/lib/admin/types'
import { db } from '@/lib/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/admin/settings — return all settings as key→value
export async function GET() {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const settings = await getAllSettings()
  return NextResponse.json({ settings })
}

// PUT /api/admin/settings — bulk upsert settings { items: { key: value } }
export async function PUT(req: Request) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const items: Record<string, string> = body?.items ?? {}
  // Only allow known keys (defensive — avoids arbitrary writes).
  const allowed = new Set(Object.values(SETTING_KEYS))
  const cleaned: Record<string, string> = {}
  for (const [k, v] of Object.entries(items)) {
    if (allowed.has(k)) cleaned[k] = String(v ?? '')
  }
  await setSettings(cleaned)
  return NextResponse.json({ ok: true, count: Object.keys(cleaned).length })
}

// POST /api/admin/settings/reset — wipe all settings back to defaults
export async function POST(req: Request) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  if (body?.action === 'reset') {
    await db.setting.deleteMany({})
    bustCache()
    return NextResponse.json({ ok: true, settings: DEFAULT_SETTINGS })
  }
  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
