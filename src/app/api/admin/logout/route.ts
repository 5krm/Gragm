import { NextResponse } from 'next/server'
import { logout } from '@/lib/admin/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// POST /api/admin/logout — clear the admin session cookie
export async function POST() {
  await logout()
  return NextResponse.json({ ok: true })
}
