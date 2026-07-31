/**
 * Server-side settings cache.
 *
 * Settings are read very frequently (every public page render) but written
 * rarely (only from the admin panel), so we cache them in-memory and
 * invalidate on writes. This keeps /api/site-config sub-millisecond.
 */
import 'server-only'
import { db } from '@/lib/db'
import { DEFAULT_SETTINGS } from './types'

const TTL_MS = 30_000 // refresh from DB every 30s even without a write
let cache: Record<string, string> | null = null
let cacheAt = 0
let pending: Promise<Record<string, string>> | null = null

async function loadFromDb(): Promise<Record<string, string>> {
  const rows = await db.setting.findMany()
  const out: Record<string, string> = { ...DEFAULT_SETTINGS }
  for (const r of rows) out[r.key] = r.value
  return out
}

/** Get all settings as a key→value record (cached). */
export async function getAllSettings(): Promise<Record<string, string>> {
  const now = Date.now()
  if (cache && now - cacheAt < TTL_MS) return cache
  if (!pending) {
    pending = loadFromDb()
      .then((v) => {
        cache = v
        cacheAt = Date.now()
        pending = null
        return v
      })
      .catch((e) => {
        pending = null
        throw e
      })
  }
  return pending
}

/** Get a single setting (falls back to default). */
export async function getSetting(key: string): Promise<string> {
  const all = await getAllSettings()
  return all[key] ?? DEFAULT_SETTINGS[key] ?? ''
}

/** Upsert a single setting and bust the cache. */
export async function setSetting(key: string, value: string): Promise<void> {
  await db.setting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  })
  bustCache()
}

/** Bulk upsert settings (used by the settings page) and bust the cache. */
export async function setSettings(items: Record<string, string>): Promise<void> {
  await db.$transaction(
    Object.entries(items).map(([key, value]) =>
      db.setting.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      }),
    ),
  )
  bustCache()
}

/** Drop the in-memory cache so the next read picks up DB changes. */
export function bustCache(): void {
  cache = null
  cacheAt = 0
}
