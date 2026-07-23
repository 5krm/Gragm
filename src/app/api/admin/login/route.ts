import { NextResponse } from 'next/server'
import { login, ensureDefaultAdmin } from '@/lib/admin/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// POST /api/admin/login — sign in as admin (sets httpOnly cookie)
export async function POST(req: Request) {
  await ensureDefaultAdmin()
  const body = await req.json().catch(() => ({}))
  const username = String(body?.username ?? '').trim()
  const password = String(body?.password ?? '')
  if (!username || !password) {
    return NextResponse.json({ error: 'Username and password are required' }, { status: 400 })
  }
  const ok = await login(username, password)
  if (!ok) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
  }
  return NextResponse.json({ ok: true, username })
}
