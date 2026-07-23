import { NextResponse } from 'next/server'
import { getCurrentAdmin, hashPassword, verifyPassword } from '@/lib/admin/auth'
import { db } from '@/lib/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// POST /api/admin/password — change the current admin's password
// Body: { current: string, next: string }
export async function POST(req: Request) {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const current = String(body?.current ?? '')
  const next = String(body?.next ?? '')
  if (next.length < 6) {
    return NextResponse.json({ error: 'New password must be at least 6 characters' }, { status: 400 })
  }
  const user = await db.adminUser.findUnique({ where: { id: admin.id } })
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  if (!verifyPassword(current, user.password)) {
    return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 })
  }
  await db.adminUser.update({ where: { id: admin.id }, data: { password: hashPassword(next) } })
  return NextResponse.json({ ok: true })
}
