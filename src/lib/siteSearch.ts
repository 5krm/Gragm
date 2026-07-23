/**
 * Per-site manga search.
 *
 * Most Arabic/WordPress manga sites use the Madara theme, which exposes a
 * JSON search endpoint at /wp-admin/admin-ajax.php (action=wp-manga-search-manga).
 * We try that first — it returns clean {title, url, type} JSON.
 *
 * Fallback: HTML scraping of /?s=query&post_type=wp-manga, extracting /manga/<slug>/
 * (or /series/manga/<id>) links from the result page.
 *
 * Also provides cached site-health checks so the UI only lists reachable sites.
 */

import { searchExtensions } from './repoCache'
import type { RepoSource } from '@shared/repoSources'

export interface SiteEntry {
  name: string
  baseUrl: string
  lang: string
  repo: string
  nsfw: boolean
  hasCloudflare: boolean
}

export interface SiteHealth {
  baseUrl: string
  status: 'ok' | 'cloudflare' | 'dead'
  httpStatus: number
  checkedAt: number
}

export interface MangaSearchHit {
  title: string
  url: string
}

const HEALTH_TTL_MS = 60 * 60 * 1000 // 1 hour
const HEALTH_TIMEOUT_MS = 10_000
const SEARCH_TIMEOUT_MS = 12_000

const healthCache = new Map<string, SiteHealth>()
const healthInflight = new Map<string, Promise<SiteHealth>>()

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'

/** Normalize a baseUrl (strip trailing slash, ensure https). */
function normUrl(u: string): string {
  let url = u.trim()
  if (!url) return url
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url
  return url.replace(/\/+$/, '')
}

/** Get all unique sources for a given language code, deduped by baseUrl. */
export async function getSitesForLanguage(lang: string): Promise<SiteEntry[]> {
  const results = await searchExtensions({ lang, includeNsfw: true, limit: 1000 })
  const seen = new Set<string>()
  const sites: SiteEntry[] = []
  for (const r of results) {
    for (const src of r.ext.sources ?? []) {
      if (src.lang !== lang) continue
      const base = normUrl(src.baseUrl)
      if (!base || seen.has(base)) continue
      seen.add(base)
      sites.push({
        name: src.name,
        baseUrl: base,
        lang: src.lang,
        repo: r.repoId,
        nsfw: r.ext.nsfw === 1,
        hasCloudflare: (src as RepoSource).hasCloudflare === 1,
      })
    }
  }
  return sites.sort((a, b) => a.name.localeCompare(b.name, 'ar'))
}

/** Check whether a site is reachable (HTTP 200, not Cloudflare 403). Cached 1h. */
export async function checkSiteHealth(baseUrl: string): Promise<SiteHealth> {
  const base = normUrl(baseUrl)
  const cached = healthCache.get(base)
  if (cached && Date.now() - cached.checkedAt < HEALTH_TTL_MS) {
    return cached
  }

  const existing = healthInflight.get(base)
  if (existing) return existing

  const promise = (async (): Promise<SiteHealth> => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS)
    try {
      const res = await fetch(base, {
        signal: controller.signal,
        redirect: 'follow',
        headers: { 'User-Agent': UA, Accept: 'text/html' },
      })
      const server = (res.headers.get('server') || '').toLowerCase()
      const isCf = server.includes('cloudflare') || server.includes('cloudfront')
      let status: SiteHealth['status']
      if (res.ok) {
        status = 'ok'
      } else if (res.status === 403 && isCf) {
        status = 'cloudflare'
      } else if (res.status >= 500) {
        status = 'dead'
      } else if (res.status === 403) {
        // 403 without CF might still be a soft block — treat as cloudflare for UX
        status = 'cloudflare'
      } else {
        status = 'dead'
      }
      const entry: SiteHealth = { baseUrl: base, status, httpStatus: res.status, checkedAt: Date.now() }
      healthCache.set(base, entry)
      return entry
    } catch {
      const entry: SiteHealth = { baseUrl: base, status: 'dead', httpStatus: 0, checkedAt: Date.now() }
      healthCache.set(base, entry)
      return entry
    } finally {
      clearTimeout(timer)
      healthInflight.delete(base)
    }
  })()

  healthInflight.set(base, promise)
  return promise
}

/** Batch health-check sites, capped concurrency to avoid hammering. */
export async function batchHealth(sites: SiteEntry[]): Promise<Map<string, SiteHealth>> {
  const map = new Map<string, SiteHealth>()
  const CONCURRENCY = 6
  let idx = 0
  async function worker() {
    while (idx < sites.length) {
      const site = sites[idx++]
      try {
        const h = await checkSiteHealth(site.baseUrl)
        map.set(site.baseUrl, h)
      } catch {
        map.set(site.baseUrl, { baseUrl: site.baseUrl, status: 'dead', httpStatus: 0, checkedAt: Date.now() })
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  return map
}

/**
 * Search for manga on a specific site.
 * Tries Madara AJAX JSON endpoint first, falls back to HTML scraping.
 */
export async function searchMangaOnSite(
  baseUrl: string,
  query: string,
): Promise<{ results: MangaSearchHit[]; method: string }> {
  const base = normUrl(baseUrl)
  const q = query.trim()
  if (!q) return { results: [], method: 'empty' }

  // 1) Try Madara AJAX JSON search (POST)
  try {
    const ajaxUrl = `${base}/wp-admin/admin-ajax.php`
    const body = new URLSearchParams({ action: 'wp-manga-search-manga', title: q })
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS)
    try {
      const res = await fetch(ajaxUrl, {
        method: 'POST',
        body,
        signal: controller.signal,
        headers: {
          'User-Agent': UA,
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
      })
      if (res.ok) {
        const ct = res.headers.get('content-type') || ''
        if (ct.includes('json')) {
          const data = await res.json()
          const arr: any[] =
            data?.success && Array.isArray(data.data)
              ? data.data
              : Array.isArray(data)
                ? data
                : Array.isArray(data?.data)
                  ? data.data
                  : []
          const hits: MangaSearchHit[] = arr
            .filter((it) => it && (it.url || it.link) && (it.title || it.name))
            .map((it) => ({
              title: String(it.title || it.name).trim(),
              url: resolveUrl(base, String(it.url || it.link)),
            }))
          if (hits.length) return { results: hits.slice(0, 30), method: 'madara-ajax' }
        }
      }
    } finally {
      clearTimeout(timer)
    }
  } catch {
    // fall through to HTML scrape
  }

  // 2) Fallback: HTML scrape /?s=query&post_type=wp-manga
  try {
    const searchUrl = `${base}/?s=${encodeURIComponent(q)}&post_type=wp-manga`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS)
    try {
      const res = await fetch(searchUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': UA, Accept: 'text/html' },
      })
      if (!res.ok) {
        return { results: [], method: `http-${res.status}` }
      }
      const html = await res.text()
      const hits = scrapeMangaLinks(base, html)
      return { results: hits.slice(0, 30), method: hits.length ? 'html-scrape' : 'no-results' }
    } finally {
      clearTimeout(timer)
    }
  } catch (err: any) {
    return { results: [], method: `error:${err?.message?.slice(0, 40) || 'unknown'}` }
  }
}

/** Extract manga series links from an HTML search results page. */
function scrapeMangaLinks(base: string, html: string): MangaSearchHit[] {
  const hits: MangaSearchHit[] = []
  const seen = new Set<string>()

  // Pattern 1: Madara h3.h4 > a (most common)
  // <h3 class="h4">  <a href="https://site/manga/slug/">Title</a>
  const re1 = /<h[23][^>]*class="[^"]*h4[^"]*"[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g
  for (const m of html.matchAll(re1)) {
    const url = resolveUrl(base, m[1])
    const title = stripTags(m[2]).trim()
    if (title && url.includes('/manga/') && !seen.has(url)) {
      seen.add(url)
      hits.push({ title, url })
    }
  }

  // Pattern 2: post-title > a
  if (!hits.length) {
    const re2 = /<(?:h[23]|div)[^>]*class="[^"]*post-title[^"]*"[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g
    for (const m of html.matchAll(re2)) {
      const url = resolveUrl(base, m[1])
      const title = stripTags(m[2]).trim()
      if (title && !seen.has(url)) {
        seen.add(url)
        hits.push({ title, url })
      }
    }
  }

  // Pattern 3: generic /manga/<slug>/ links (last resort, may include chapter links)
  if (!hits.length) {
    const re3 = /<a[^>]*href="([^"]+\/manga\/[^"]+)\/?"[^>]*>([^<]{2,80})<\/a>/g
    for (const m of html.matchAll(re3)) {
      const url = resolveUrl(base, m[1])
      const title = m[2].trim()
      // Skip chapter links (slug/chapter-number)
      if (title && !url.match(/\/manga\/[^/]+\/[^/]+\/?$/) && !seen.has(url)) {
        seen.add(url)
        hits.push({ title, url })
      }
    }
  }

  // Pattern 4: AriaToon-style /series/manga/<uuid>
  if (!hits.length) {
    const re4 = /<a[^>]*href="([^"]+\/series\/manga\/[^"]+)\/?"[^>]*>([^<]{2,80})<\/a>/g
    for (const m of html.matchAll(re4)) {
      const url = resolveUrl(base, m[1])
      const title = m[2].trim()
      if (title && !seen.has(url)) {
        seen.add(url)
        hits.push({ title, url })
      }
    }
  }

  return hits
}

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

function resolveUrl(base: string, href: string): string {
  if (/^https?:\/\//i.test(href)) return href
  if (href.startsWith('//')) return 'https:' + href
  if (href.startsWith('/')) return base + href
  return base + '/' + href
}
