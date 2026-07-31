/**
 * Admin authentication helpers.
 *
 * Uses a simple signed-cookie session (no NextAuth dependency for the admin
 * area). Passwords are hashed with Node's built-in scrypt. On first run a
 * default admin/admin account is created automatically so the panel is
 * reachable out-of-the-box — the UI forces a password change reminder.
 */
import 'server-only'
import { cookies } from 'next/headers'
import crypto from 'crypto'
import { db } from '@/lib/db'

const SESSION_COOKIE = 'mg_admin'
const SESSION_MAX_AGE = 60 * 60 * 24 * 7 // 7 days
const SECRET = process.env.ADMIN_SESSION_SECRET || 'mangagrabber-admin-dev-secret-change-me'

function sign(payload: string): string {
  const h = crypto.createHmac('sha256', SECRET).update(payload).digest('hex')
  return `${payload}.${h}`
}

function verify(token: string): string | null {
  const idx = token.lastIndexOf('.')
  if (idx < 0) return null
  const payload = token.slice(0, idx)
  const sig = token.slice(idx + 1)
  const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('hex')
  // timing-safe compare
  const a = Buffer.from(sig, 'hex')
  const b = Buffer.from(expected, 'hex')
  if (a.length !== b.length) return null
  if (!crypto.timingSafeEqual(a, b)) return null
  return payload
}

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex')
  return `scrypt$${salt}$${hash}`
}

export function verifyPassword(plain: string, stored: string): boolean {
  try {
    const [scheme, salt, hash] = stored.split('$')
    if (scheme !== 'scrypt' || !salt || !hash) return false
    const computed = crypto.scryptSync(plain, salt, 64).toString('hex')
    const a = Buffer.from(computed, 'hex')
    const b = Buffer.from(hash, 'hex')
    if (a.length !== b.length) return false
    return crypto.timingSafeEqual(a, b)
  } catch {
    return false
  }
}

/** Create the default admin user if none exists. Idempotent. */
export async function ensureDefaultAdmin(): Promise<void> {
  const count = await db.adminUser.count()
  if (count > 0) return
  await db.adminUser.create({
    data: {
      username: 'admin',
      password: hashPassword('admin'),
    },
  })
}

/** Verify credentials and set the session cookie. Returns true on success. */
export async function login(username: string, password: string): Promise<boolean> {
  await ensureDefaultAdmin()
  const user = await db.adminUser.findUnique({ where: { username } })
  if (!user) return false
  if (!verifyPassword(password, user.password)) return false
  const payload = JSON.stringify({ id: user.id, u: user.username, ts: Date.now() })
  const token = sign(payload)
  const store = await cookies()
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  })
  return true
}

/** Clear the session cookie. */
export async function logout(): Promise<void> {
  const store = await cookies()
  store.delete(SESSION_COOKIE)
}

/** Returns the current admin user record if the session cookie is valid. */
export async function getCurrentAdmin(): Promise<{ id: string; username: string } | null> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (!token) return null
  const payload = verify(token)
  if (!payload) return null
  try {
    const data = JSON.parse(payload)
    if (!data?.id || !data?.u) return null
    return { id: data.id, username: data.u }
  } catch {
    return null
  }
}

/** Throw a 401 response-friendly error if not authenticated. */
export async function requireAdmin(): Promise<{ id: string; username: string }> {
  const admin = await getCurrentAdmin()
  if (!admin) {
    throw new Error('UNAUTHORIZED')
  }
  return admin
}
