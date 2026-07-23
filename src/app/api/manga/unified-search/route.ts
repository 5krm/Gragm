/**
 * POST /api/manga/unified-search
 *   { query: string, lang: string }
 *
 * Unified manga search across ALL working sites for a given language.
 *
 * Flow:
 *   1. Get every site that serves the requested language (deduped by baseUrl).
 *   2. Batch health-check them (1h cache) — keep only "ok" sites.
 *   3. Search up to N (8) healthiest sites in parallel for the query.
 *   4. Also hit MangaDex (it hosts translations in many languages) and merge.
 *   5. Return aggregated, deduped results tagged with their source site.
 *
 * The frontend just shows one box: "Search for manga" — no manual site picking.
 *
 * Response:
 *   {
 *     query, lang,
 *     sitesChecked: number,
 *     sitesOk: number,
 *     mangadexIncluded: boolean,
 *     results: Array<{
 *       title, url,
 *       source: { name, baseUrl, repo, health, kind: 'site'|'mangadex' },
 *       coverUrl?, description?, tags?, status?, year?, lastChapter?
 *     }>
 *   }
 */

import { NextResponse } from 'next/server'
import {
  getSitesForLanguage,
  batchHealth,
  searchMangaOnSite,
  type SiteEntry,
} from '@/lib/siteSearch'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MAX_SITES_TO_SEARCH = 8
const MANGADEX_TIMEOUT_MS = 10_000

interface UnifiedHit {
  title: string
  url: string
  source: {
    name: string
    baseUrl: string
    repo?: string
    health: string
    kind: 'site' | 'mangadex'
  }
  coverUrl?: string | null
  description?: string
  tags?: string[]
  status?: string
  year?: number | null
  lastChapter?: string
}

export async function POST(req: Request) {
  let body: any = {}
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const query: string = String(body?.query || '').trim()
  const lang: string = String(body?.lang || 'ar').toLowerCase().trim()

  if (!query) {
    return NextResponse.json({ error: 'Search query is required.' }, { status: 400 })
  }
  if (query.length > 120) {
    return NextResponse.json({ error: 'Query too long (max 120 chars).' }, { status: 400 })
  }

  // Run both branches in parallel: native sites + MangaDex
  const [sitesResult, mangadexResult] = await Promise.all([
    searchNativeSites(query, lang),
    searchMangaDex(query, lang).catch(() => ({ results: [] as UnifiedHit[], included: false })),
  ])

  // Merge + dedupe by URL (case-insensitive)
  const seen = new Set<string>()
  const merged: UnifiedHit[] = []

  // MangaDex first (richest metadata), then native site hits
  for (const r of mangadexResult.results) {
    const key = r.url.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(r)
  }
  for (const r of sitesResult.results) {
    const key = r.url.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(r)
  }

  return NextResponse.json({
    query,
    lang,
    sitesChecked: sitesResult.checked,
    sitesOk: sitesResult.ok,
    mangadexIncluded: mangadexResult.included,
    count: merged.length,
    results: merged,
  })
}

/* ─── Native site search ─── */

async function searchNativeSites(
  query: string,
  lang: string,
): Promise<{ checked: number; ok: number; results: UnifiedHit[] }> {
  let sites: SiteEntry[] = []
  try {
    sites = await getSitesForLanguage(lang)
  } catch {
    sites = []
  }
  if (!sites.length) return { checked: 0, ok: 0, results: [] }

  // Health-check all sites (cached 1h)
  const healthMap = await batchHealth(sites)
  const okSites = sites.filter((s) => healthMap.get(s.baseUrl)?.status === 'ok')
  // Cap to N healthiest (alphabetical for determinism)
  const toSearch = okSites.slice(0, MAX_SITES_TO_SEARCH)

  // Search in parallel with a small concurrency pool
  const hits: UnifiedHit[] = []
  const POOL = 6
  let idx = 0
  async function worker() {
    while (idx < toSearch.length) {
      const site = toSearch[idx++]
      try {
        const { results } = await searchMangaOnSite(site.baseUrl, query)
        for (const h of results) {
          hits.push({
            title: h.title,
            url: h.url,
            source: {
              name: site.name,
              baseUrl: site.baseUrl,
              repo: site.repo,
              health: 'ok',
              kind: 'site',
            },
          })
        }
      } catch {
        // skip failed site
      }
    }
  }
  await Promise.all(Array.from({ length: POOL }, worker))

  return { checked: sites.length, ok: okSites.length, results: hits }
}

/* ─── MangaDex search (optional, enriched metadata) ─── */

async function searchMangaDex(
  query: string,
  lang: string,
): Promise<{ results: UnifiedHit[]; included: boolean }> {
  const MANGADEX_API = 'https://api.mangadex.org'
  // MangaDex supports availableTranslatedLanguage[]=ar / en / etc.
  let searchUrl =
    `${MANGADEX_API}/manga?limit=15&title=${encodeURIComponent(query)}` +
    `&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica` +
    `&order[relevance]=desc`
  if (lang && lang !== 'all') {
    searchUrl += `&availableTranslatedLanguage[]=${encodeURIComponent(lang)}`
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), MANGADEX_TIMEOUT_MS)
  try {
    const res = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'application/json',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
    })
    if (!res.ok) return { results: [], included: false }
    const json = await res.json()
    if (json?.result !== 'ok' || !Array.isArray(json?.data)) {
      return { results: [], included: false }
    }

    const results: UnifiedHit[] = json.data.map((manga: any) => {
      const attrs = manga?.attributes || {}
      const id = manga?.id || ''
      const titleObj = attrs.title || {}
      const title =
        titleObj.en || titleObj['en-US'] || titleObj.ja || titleObj.jp || titleObj.ro ||
        titleObj.ar || Object.values(titleObj)[0] || 'Untitled'
      const descObj = attrs.description || {}
      const description =
        (descObj.en || descObj.ar || descObj['en-US'] || Object.values(descObj)[0] || '').slice(0, 200)
      let coverUrl: string | null = null
      const coverRel = (manga?.relationships || []).find((r: any) => r?.type === 'cover_art')
      if (coverRel?.attributes?.fileName) {
        coverUrl = `https://uploads.mangadex.org/covers/${id}/${coverRel.attributes.fileName}.256.jpg`
      }
      const tags = (attrs.tags || [])
        .map((t: any) => {
          const n = t?.attributes?.name || {}
          return n.en || n['en-US'] || Object.values(n)[0] || ''
        })
        .filter(Boolean)
        .slice(0, 5)
      return {
        title,
        url: `https://mangadex.org/title/${id}`,
        source: {
          name: 'MangaDex',
          baseUrl: 'https://mangadex.org',
          health: 'ok',
          kind: 'mangadex',
        },
        coverUrl,
        description,
        tags,
        status: attrs.status || 'unknown',
        year: attrs.year || null,
        lastChapter: attrs.lastChapter || '?',
      }
    })

    return { results, included: true }
  } catch {
    return { results: [], included: false }
  } finally {
    clearTimeout(timer)
  }
}
