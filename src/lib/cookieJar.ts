/**
 * Cookie jar persistence — saves/restores cf_clearance cookies + User-Agent per site
 * in localStorage so the user doesn't have to re-paste them every time.
 *
 * Storage format:
 *   Key: "mangagrabber_cookies_{domain}"
 *   Value: { cookies: string, userAgent: string, savedAt: number }
 */

const STORAGE_PREFIX = 'mangagrabber_cookies_'

export interface SavedBypass {
  cookies: string
  userAgent: string
  savedAt: number
}

/** Get the domain from a URL for storage key. */
export function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    // Fallback: extract domain-like portion
    return url.replace(/^https?:\/\//, '').split('/')[0].replace(/^www\./, '')
  }
}

/** Save cookies + UA for a site. */
export function saveBypassCookies(url: string, cookies: string, userAgent: string): void {
  if (!cookies.trim() || !url) return
  const domain = getDomain(url)
  const entry: SavedBypass = {
    cookies: cookies.trim(),
    userAgent: userAgent.trim(),
    savedAt: Date.now(),
  }
  try {
    localStorage.setItem(STORAGE_PREFIX + domain, JSON.stringify(entry))
  } catch {
    // localStorage quota exceeded — ignore
  }
}

/** Load saved cookies + UA for a site. Returns null if not saved. */
export function loadBypassCookies(url: string): SavedBypass | null {
  const domain = getDomain(url)
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + domain)
    if (!raw) return null
    const entry: SavedBypass = JSON.parse(raw)
    // Expire after 48 hours (cf_clearance typically lasts 1-2 hours, but we keep the saved data longer for convenience)
    if (Date.now() - entry.savedAt > 48 * 60 * 60 * 1000) return null
    return entry
  } catch {
    return null
  }
}

/** Get all saved bypass entries (for the "Saved Sessions" list). */
export function getAllSavedBypasses(): Array<{ domain: string; entry: SavedBypass }> {
  const entries: Array<{ domain: string; entry: SavedBypass }> = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(STORAGE_PREFIX)) {
        const domain = key.slice(STORAGE_PREFIX.length)
        const raw = localStorage.getItem(key)
        if (!raw) continue
        try {
          const entry: SavedBypass = JSON.parse(raw)
          if (Date.now() - entry.savedAt > 48 * 60 * 60 * 1000) {
            localStorage.removeItem(key) // Auto-clean expired
            continue
          }
          entries.push({ domain, entry })
        } catch {
          localStorage.removeItem(key) // Clean corrupted entry
        }
      }
    }
  } catch {
    // localStorage not available
  }
  return entries.sort((a, b) => b.entry.savedAt - a.entry.savedAt)
}

/** Delete a saved bypass entry for a domain. */
export function deleteBypassCookies(urlOrDomain: string): void {
  const domain = urlOrDomain.includes('/') ? getDomain(urlOrDomain) : urlOrDomain
  try {
    localStorage.removeItem(STORAGE_PREFIX + domain)
  } catch {}
}

/** Auto-fill manual cookies + UA from saved data for the current URL. */
export function autoFillFromSaved(url: string): { cookies: string; userAgent: string } | null {
  const saved = loadBypassCookies(url)
  if (!saved) return null
  return { cookies: saved.cookies, userAgent: saved.userAgent }
}
