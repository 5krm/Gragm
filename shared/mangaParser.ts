import * as cheerio from 'cheerio'
import { URL as NodeURL } from 'url'
import type { BypassSession } from '@shared/types'

/**
 * Shared manga parser (port of the Python HybridFastDownloader logic).
 * Pure module: depends only on `cheerio` + global `fetch`.
 * Used by both the Next.js API route and the downloader mini-service.
 */

export interface Chapter {
  url: string
  title: string
  number: number
}

export interface MangaInfo {
  title: string
  url: string
  site: string
  coverUrl: string | null
  chapters: Chapter[]
}

export type ParseOutcome =
  | { kind: 'ok'; info: MangaInfo }
  | { kind: 'cloudflare'; site: string; detail: string }
  | { kind: 'http_error'; status: number; detail: string }
  | { kind: 'blocked'; detail: string }
  | { kind: 'no_chapters'; info: MangaInfo }
  | { kind: 'network'; detail: string }

const BROWSER_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept:
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  'Accept-Encoding': 'gzip, deflate, br',
  'Cache-Control': 'no-cache',
  'Upgrade-Insecure-Requests': '1',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Sec-Fetch-User': '?1',
}

// Patterns that indicate a non-chapter image (covers, thumbs, logos, ads...)
const EXCLUDE_PATTERNS = [
  'logo', 'icon', 'avatar', 'banner', 'cover', 'thumb', 'poster', 'novel',
  'manga-cover', 'series-cover', 'book-cover', 'recommendation', 'related',
  'popular', 'trending', 'sidebar', 'widget', 'footer', 'header', 'nav',
  'profile', 'user', '/covers/', '/thumbnails/', '/posters/', '/novel/',
  'placeholder', 'loading', 'lazyload', 'default', 'blank', 'sprite', 'ad-',
  'advertisement', 'social', 'facebook', 'twitter', 'discord', 'patreon',
]

export function isValidChapterImage(url: string): boolean {
  const lower = url.toLowerCase()
  if (!EXCLUDE_PATTERNS.every((p) => !lower.includes(p))) return false
  return /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(lower)
}

function resolveUrl(href: string, base: string): string {
  if (!href) return ''
  if (href.startsWith('//')) return 'https:' + href
  if (href.startsWith('http')) return href
  try {
    return new NodeURL(href, base).href
  } catch {
    return href
  }
}

function getSite(url: string): string {
  try {
    return new NodeURL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function chapterNumberFromTitle(title: string): number {
  const match = title.match(/(\d+(?:\.\d+)?)/)
  return match ? parseFloat(match[1]) : 0
}

/** Detect Cloudflare challenge / interstitial pages. */
function detectCloudflare(html: string, status: number, headers: Headers): boolean {
  if (status === 403 || status === 429 || status === 503 || status === 504) {
    const server = (headers.get('server') || '').toLowerCase()
    if (server.includes('cloudflare')) return true
  }
  const lower = html.slice(0, 4000).toLowerCase()
  if (
    lower.includes('<title>just a moment') ||
    lower.includes('attention required! | cloudflare') ||
    lower.includes('cf-browser-verification') ||
    lower.includes('cf-challenge-running') ||
    lower.includes('/cdn-cgi/challenge-platform/') ||
    lower.includes('challenges.cloudflare.com')
  ) {
    return true
  }
  return false
}

async function fetchHtml(
  url: string,
  referer?: string,
  session?: BypassSession,
  timeoutMs = 30000,
): Promise<{ html: string; finalUrl: string; status: number; headers: Headers }> {
  const headers: Record<string, string> = { ...BROWSER_HEADERS }
  if (referer) headers['Referer'] = referer
  if (session) {
    if (session.userAgent) headers['User-Agent'] = session.userAgent
    const cookieStr = session.cookies.map((c) => `${c.name}=${c.value}`).join('; ')
    if (cookieStr) headers['Cookie'] = cookieStr
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      headers,
      redirect: 'follow',
      signal: controller.signal,
    })
    const html = await res.text()
    return { html, finalUrl: res.url || url, status: res.status, headers: res.headers }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Parse a manga page and return a typed outcome (ok / cloudflare / http_error / no_chapters / network).
 */
export async function parseManga(mangaUrl: string): Promise<ParseOutcome> {
  let html: string, finalUrl: string, status: number, headers: Headers
  try {
    const r = await fetchHtml(mangaUrl)
    html = r.html
    finalUrl = r.finalUrl
    status = r.status
    headers = r.headers
  } catch (e: any) {
    return { kind: 'network', detail: e?.message || String(e) }
  }

  const site = getSite(finalUrl)

  if (detectCloudflare(html, status, headers)) {
    return {
      kind: 'cloudflare',
      site,
      detail:
        'This site is protected by Cloudflare. Plain HTTP requests cannot solve the JS challenge, so chapters cannot be read. Try a different source or a site without Cloudflare protection.',
    }
  }

  if (status === 403 || status === 451) {
    return {
      kind: 'blocked',
      detail: `The site returned HTTP ${status} and blocked the request (likely a bot firewall or geo-block).`,
    }
  }
  if (status >= 500) {
    return {
      kind: 'http_error',
      status,
      detail: `The site returned HTTP ${status}. It may be temporarily unavailable.`,
    }
  }
  if (status === 404) {
    return {
      kind: 'http_error',
      status,
      detail: 'The page was not found (404). Check that the URL points to a manga series page.',
    }
  }

  const info = extractMangaFromHtml(html, finalUrl)

  // Madara AJAX fallback: many Madara themes (e.g. 3asq.online) leave the
  // chapter list as an empty #manga-chapters-holder placeholder and load the
  // real list via POST {mangaUrl}ajax/chapters/?t=1 after page render.
  // A plain scrape of the initial HTML returns 0 chapters — fetch the AJAX
  // endpoint and merge the result.
  if (!info.chapters.length && hasMadaraAjaxPlaceholder(html)) {
    const ajaxHtml = await fetchMadaraAjaxChapters(finalUrl)
    if (ajaxHtml) {
      const ajaxChapters = extractChaptersFromHtml(ajaxHtml, finalUrl)
      if (ajaxChapters.length) {
        return { kind: 'ok', info: { ...info, chapters: ajaxChapters } }
      }
    }
  }

  if (!info.chapters.length) {
    return { kind: 'no_chapters', info }
  }
  return { kind: 'ok', info }
}

/** Parse already-fetched HTML into a MangaInfo (used by the browser-bypass path). */
export function extractMangaFromHtml(html: string, finalUrl: string): MangaInfo {
  const site = getSite(finalUrl)
  const $ = cheerio.load(html)

  // Title
  const title =
    $('h1.post-title, .post-title h1, .post-title h3, h1.entry-title, .story-title h2, .story-title h3, h1').first().text().trim() ||
    $('meta[property="og:title"]').attr('content')?.trim() ||
    $('title').first().text().trim().split(/\s*[|\-–]\s*/)[0].trim() ||
    decodeURIComponent(finalUrl.replace(/\/$/, '').split('/').pop() || '').replace(/[-_]/g, ' ') ||
    'Untitled Manga'

  // Cover image
  let coverUrl: string | null = null
  const coverSel = [
    '.summary_image img',
    '.tab-summary .img img',
    '.manga-cover img',
    '.series-cover img',
    '.post-thumbnail img',
    'meta[property="og:image"]',
  ]
  for (const sel of coverSel) {
    const el = $(sel).first()
    if (el.length) {
      const raw =
        el.attr('content') || el.attr('data-src') || el.attr('data-lazy-src') || el.attr('src')
      if (raw) {
        coverUrl = resolveUrl(raw, finalUrl)
        break
      }
    }
  }

  const chapters = extractChaptersFromCheerio($, finalUrl)
  return { title, url: finalUrl, site, coverUrl, chapters }
}

/**
 * Chapter selectors covering WP Manga + Madara + custom themes.
 * Order matters: the most specific (li.wp-manga-chapter a) is tried first.
 */
const CHAPTER_SELECTORS = [
  'li.wp-manga-chapter a',
  '.chapter-link a',
  'ul.main li a',
  '.listing-chapters_wrap a',
  '.version-chap a',
  '.lchx a',
  '.eplister li a',
  'ul.chapter-list li a',
  '.manga-chapters a',
  '.chapters-list a',
  '#chapterlist a',
  '.chapter-listing a',
  'a[href*="/chapter-"]',
  'a[href*="-chapter-"]',
  'a[href*="/chapter/"]',
  'a[href*="/chapters/"]',
]

/** Extract chapters from a loaded cheerio instance. */
function extractChaptersFromCheerio(
  $: cheerio.CheerioAPI,
  finalUrl: string,
): Chapter[] {
  const seen = new Set<string>()
  const chapters: Chapter[] = []

  for (const selector of CHAPTER_SELECTORS) {
    const links = $(selector)
    if (!links.length) continue
    links.each((_, el) => {
      const a = $(el)
      let href = a.attr('href') || ''
      const t = a.text().trim()
      if (!href || !t) return
      href = resolveUrl(href, finalUrl)
      if (seen.has(href)) return
      // Exclude taxonomy/listing/nav URLs — but NOT chapter URLs that live
      // under a /manga/{slug}/ or /novel/{slug}/ base path (e.g.
      // https://3asq.online/manga/the-gift-of-the-magi/6/). Only exclude
      // /manga-{taxonomy}/, /novel-{taxonomy}/, and standalone /genre/, /author/,
      // /tag/, /page/, /category/, /comment/, /user/, /login/, /register/ segments.
      if (
        /\/(manga|novel)-(genre|author|tag|category|artist)|\/(genre|author|tag|category|artist|page|comment|user|login|register)\b/i.test(
          href,
        )
      )
        return
      seen.add(href)
      chapters.push({ url: href, title: t, number: chapterNumberFromTitle(t) })
    })
    if (chapters.length) break
  }

  const byNum = new Map<number, Chapter>()
  for (const ch of chapters) {
    if (!byNum.has(ch.number)) byNum.set(ch.number, ch)
  }
  return Array.from(byNum.values()).sort((a, b) => a.number - b.number)
}

/**
 * Madara themes (e.g. 3asq.online) load the chapter list into
 * `#manga-chapters-holder` via a POST to `{mangaUrl}ajax/chapters/?t=1` AFTER
 * the initial page render. The initial HTML contains only an empty placeholder,
 * so a plain scrape returns 0 chapters.
 *
 * Detect the placeholder so callers know to fetch the AJAX endpoint.
 */
export function hasMadaraAjaxPlaceholder(html: string): boolean {
  return html.includes('manga-chapters-holder')
}

/**
 * Fetch the Madara AJAX chapter list HTML.
 * Returns null on any failure (network, non-200, no wp-manga-chapter in response).
 *
 * If a `session` (browser-bypass cookies + UA) is supplied, it is reused so the
 * request succeeds on Cloudflare-protected Madara sites.
 */
export async function fetchMadaraAjaxChapters(
  mangaUrl: string,
  session?: BypassSession,
): Promise<string | null> {
  try {
    const base = mangaUrl.endsWith('/') ? mangaUrl : mangaUrl + '/'
    const ajaxUrl = `${base}ajax/chapters/?t=1`
    const headers: Record<string, string> = {
      ...BROWSER_HEADERS,
      'Content-Type': 'application/x-www-form-urlencoded',
      'X-Requested-With': 'XMLHttpRequest',
      Referer: mangaUrl,
      Origin: (() => {
        try {
          const u = new NodeURL(mangaUrl)
          return `${u.protocol}//${u.host}`
        } catch {
          return ''
        }
      })(),
    }
    if (session) {
      if (session.userAgent) headers['User-Agent'] = session.userAgent
      const cookieStr = session.cookies.map((c) => `${c.name}=${c.value}`).join('; ')
      if (cookieStr) headers['Cookie'] = cookieStr
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 30000)
    let res: Response
    try {
      res = await fetch(ajaxUrl, {
        method: 'POST',
        headers,
        redirect: 'follow',
        signal: controller.signal,
      })
    } finally {
      clearTimeout(timer)
    }
    if (!res.ok) return null
    const html = await res.text()
    // Sanity check: must look like a Madara chapter list.
    if (!html.includes('wp-manga-chapter')) return null
    return html
  } catch {
    return null
  }
}

/** Extract chapters from an HTML fragment (used for AJAX-loaded chapter lists). */
export function extractChaptersFromHtml(html: string, finalUrl: string): Chapter[] {
  const $ = cheerio.load(html)
  return extractChaptersFromCheerio($, finalUrl)
}

/**
 * Backwards-compatible wrapper used by the API route.
 * Returns MangaInfo; throws an Error with a human-friendly message on failure.
 */
export async function parseMangaChapters(mangaUrl: string): Promise<MangaInfo> {
  const outcome = await parseManga(mangaUrl)
  switch (outcome.kind) {
    case 'ok':
    case 'no_chapters':
      return outcome.info
    case 'cloudflare':
      throw new Error(
        `Cloudflare-protected site (${outcome.site}). The downloader cannot solve the JS challenge — try another source.`,
      )
    case 'http_error':
      throw new Error(`HTTP ${outcome.status}: ${outcome.detail}`)
    case 'blocked':
      throw new Error(outcome.detail)
    case 'network':
      throw new Error(`Network error: ${outcome.detail}`)
  }
}

/**
 * Extract the list of chapter page image URLs from a chapter page.
 * If a `session` (browser-bypass cookies + UA) is supplied, it is reused so the
 * fast-HTTP request is not blocked by Cloudflare again.
 */
export async function getChapterImages(
  chapterUrl: string,
  mangaUrl?: string,
  session?: BypassSession,
): Promise<string[]> {
  const { html, finalUrl } = await fetchHtml(chapterUrl, mangaUrl, session)
  return extractChapterImages(html, finalUrl)
}

/** Extract chapter image URLs from already-fetched HTML (browser-bypass path). */
export function extractChapterImages(html: string, finalUrl: string): string[] {
  const $ = cheerio.load(html)
  const images: string[] = []

  const imgUrlRegex = /https?:\/\/[^\s"'<>\\\])]+\.(?:jpg|jpeg|png|webp|gif)(\?[^\s"'<>\\\])]*)?/gi
  const jsPatterns = [
    /chapter_preloaded_images\s*[:=]\s*(\[[\s\S]*?\])/i,
    /\bimages\s*[:=]\s*(\[[\s\S]*?\])/,
    /\bpages\s*[:=]\s*(\[[\s\S]*?\])/,
    /ts_reader\.run\(\s*(\{[\s\S]*?\})\s*\)/,
  ]
  for (const pattern of jsPatterns) {
    const matches = html.match(pattern)
    if (matches) {
      const raw = matches[1]
      const urls = raw.match(imgUrlRegex)
      if (urls) {
        for (const u of urls) {
          if (isValidChapterImage(u)) images.push(u)
        }
      }
      if (images.length) break
    }
  }

  if (!images.length) {
    const all = html.match(imgUrlRegex) || []
    for (const u of all) {
      if (isValidChapterImage(u)) images.push(u)
    }
  }

  if (!images.length) {
    $(
      '.related-manga, .recommendation, .sidebar, .footer, .nav, .header, .comments, .widget, .popular, .trending, .latest, .hot, .top-manga, .manga-list, .series-list, [class*="recommend"], [class*="related"], [class*="popular"], [class*="sidebar"], [class*="footer"], [class*="widget"]',
    ).remove()

    const containerSelectors = [
      '.reading-content img',
      '.page-break img',
      '.wp-manga-chapter-img',
      '#readerarea img',
      '.chapter-content img',
      '.entry-content img',
      '.post-content img',
      '.read-container img',
      '.read-img img',
      'img.wp-manga-chapter-img',
    ]
    for (const selector of containerSelectors) {
      $(selector).each((_, el) => {
        const img = $(el)
        const src = (
          img.attr('data-src') ||
          img.attr('data-lazy-src') ||
          img.attr('data-cfsrc') ||
          img.attr('src') ||
          ''
        ).trim()
        if (!src) return
        const abs = resolveUrl(src, finalUrl)
        if (isValidChapterImage(abs)) images.push(abs)
      })
      if (images.length) break
    }
  }

  return Array.from(new Set(images))
}

// ===== MangaDex API integration =====
//
// MangaDex is a JS SPA — the HTML returned by `https://mangadex.org/title/{uuid}/...`
// contains no chapter links. Instead, the public REST API at `api.mangadex.org`
// exposes everything we need (manga metadata, paginated chapter feed, per-chapter
// image manifest). No auth required.
//
// Flow:
//   1. parseMangaDex(mangaUrl) -> MangaInfo  (manga info + chapter list)
//      Each Chapter.url is the at-home server endpoint that resolves the page
//      manifest, i.e. `https://api.mangadex.org/at-home/server/{chapterId}`.
//   2. getMangaDexChapterImages(chapter.url) -> string[]   (full-quality image URLs)
//   3. The downloader fetches those image URLs from `uploads.mangadex.org` with a
//      `Referer: https://mangadex.org/` header (otherwise some CDNs 403).

const MANGADEX_API = 'https://api.mangadex.org'

/** Typed error for MangaDex API failures (rate limit, 404, network, ...). */
export class MangaDexError extends Error {
  kind:
    | 'rate_limited'
    | 'http_error'
    | 'network'
    | 'not_found'
    | 'invalid_url'
    | 'no_chapters'
  status?: number

  constructor(
    kind:
      | 'rate_limited'
      | 'http_error'
      | 'network'
      | 'not_found'
      | 'invalid_url'
      | 'no_chapters',
    message: string,
    status?: number,
  ) {
    super(message)
    this.name = 'MangaDexError'
    this.kind = kind
    this.status = status
  }
}

/** True if the URL points at mangadex.org (the SPA). API URLs themselves are
 *  NOT considered MangaDex manga URLs. */
export function isMangaDexUrl(url: string): boolean {
  try {
    const u = new NodeURL(url)
    return u.hostname === 'mangadex.org' || u.hostname.endsWith('.mangadex.org')
  } catch {
    return false
  }
}

/** Extract a MangaDex manga UUID from a title URL.
 *  Accepts `https://mangadex.org/title/{uuid}` and `…/title/{uuid}/{slug}`. */
function extractMangaDexId(url: string): string | null {
  const m = url.match(
    /\/title\/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/,
  )
  if (m) return m[1]
  // Rare but valid: bare 32-hex-char UUIDs without hyphens.
  const m2 = url.match(/\/title\/([0-9a-fA-F]{32})(?:[/?#]|$)/)
  return m2 ? m2[1] : null
}

/** Pick the best English-ish title from MangaDex's localized title map. */
function pickLocalized(
  obj: Record<string, string> | undefined | null,
): string {
  if (!obj) return ''
  return (
    obj.en ||
    obj['en-US'] ||
    obj.ja ||
    obj.jp ||
    obj.ro ||
    obj['ja-ro'] ||
    Object.values(obj)[0] ||
    ''
  )
}

/** JSON fetch helper that throws MangaDexError on rate-limit / 4xx / 5xx. */
async function mdFetch(url: string): Promise<any> {
  let res: Response
  try {
    res = await fetch(url, {
      headers: {
        'User-Agent': BROWSER_HEADERS['User-Agent'],
        Accept: 'application/json',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
    })
  } catch (e: any) {
    throw new MangaDexError(
      'network',
      `Network error contacting MangaDex API: ${e?.message || e}`,
    )
  }
  if (res.status === 429) {
    throw new MangaDexError(
      'rate_limited',
      'MangaDex API rate limit hit (HTTP 429). Please wait a few seconds and try again.',
      429,
    )
  }
  if (res.status === 404) {
    throw new MangaDexError(
      'not_found',
      'MangaDex returned 404 — the manga ID was not found. Check that the URL points to a valid title.',
      404,
    )
  }
  if (!res.ok) {
    throw new MangaDexError(
      'http_error',
      `MangaDex API returned HTTP ${res.status}.`,
      res.status,
    )
  }
  try {
    return await res.json()
  } catch (e: any) {
    throw new MangaDexError(
      'http_error',
      `Failed to parse MangaDex API JSON response: ${e?.message || e}`,
    )
  }
}

/**
 * Fetch manga metadata + the full English chapter list from MangaDex's REST API.
 * Each returned Chapter.url is the at-home server endpoint
 * `https://api.mangadex.org/at-home/server/{chapterId}` so the downloader can
 * later resolve the page manifest. Chapters are sorted ascending by number.
 *
 * Throws MangaDexError on any failure (rate limit, 404, network, ...).
 */
export async function parseMangaDex(mangaUrl: string): Promise<MangaInfo> {
  const id = extractMangaDexId(mangaUrl)
  if (!id) {
    throw new MangaDexError(
      'invalid_url',
      `Could not extract a MangaDex manga UUID from URL: ${mangaUrl}`,
    )
  }

  // 1. Fetch the manga entity (title, alt titles, cover_art relationship).
  //    `includes[]=cover_art` is required to get the cover filename inline.
  const mangaJson = await mdFetch(
    `${MANGADEX_API}/manga/${id}?includes[]=cover_art`,
  )
  if (mangaJson?.result !== 'ok' || !mangaJson?.data) {
    throw new MangaDexError(
      'http_error',
      'MangaDex manga endpoint did not return a valid entity.',
    )
  }
  const mangaData = mangaJson.data
  const attrs = mangaData.attributes || {}
  const title =
    pickLocalized(attrs.title) ||
    pickLocalized(attrs.altTitles?.[0]) ||
    'Untitled Manga'

  // Cover URL — MangaDex serves covers at uploads.mangadex.org/covers/{id}/{file}.
  // Use the .512.jpg variant for a reasonable thumbnail size.
  let coverUrl: string | null = null
  const coverRel = (mangaData.relationships || []).find(
    (r: any) => r?.type === 'cover_art',
  )
  if (coverRel?.attributes?.fileName) {
    coverUrl = `https://uploads.mangadex.org/covers/${id}/${coverRel.attributes.fileName}.512.jpg`
  }

  // 2. Paginate the manga feed (EN, ascending by chapter number).
  //    100 per page is the API max; loop until we have everything.
  const chapters: Chapter[] = []
  const seen = new Set<string>()
  const limit = 100
  let offset = 0
  let total = Infinity
  // Hard cap to avoid runaway loops on a misbehaving API.
  while (offset < total && chapters.length < 5000) {
    const feedUrl =
      `${MANGADEX_API}/manga/${id}/feed?limit=${limit}&offset=${offset}` +
      `&translatedLanguage[]=en&order[chapter]=asc` +
      `&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica`
    const feed = await mdFetch(feedUrl)
    if (feed?.result !== 'ok' || !Array.isArray(feed?.data)) {
      throw new MangaDexError(
        'http_error',
        'MangaDex feed endpoint did not return a valid collection.',
      )
    }
    total = typeof feed.total === 'number' ? feed.total : offset + feed.data.length
    for (const ch of feed.data) {
      const chId = ch?.id
      if (!chId) continue
      if (seen.has(chId)) continue
      seen.add(chId)
      const a = ch?.attributes || {}
      const numStr = a.chapter ? String(a.chapter) : ''
      const num = numStr ? parseFloat(numStr) : 0
      const chTitle = a.title ? String(a.title).trim() : ''
      const label = chTitle
        ? `Chapter ${numStr || num}: ${chTitle}`
        : `Chapter ${numStr || num}`
      chapters.push({
        url: `${MANGADEX_API}/at-home/server/${chId}`,
        title: label,
        number: isNaN(num) ? 0 : num,
      })
    }
    offset += feed.data.length
    if (feed.data.length === 0) break
  }

  if (!chapters.length) {
    throw new MangaDexError(
      'no_chapters',
      'MangaDex returned no English chapters for this manga.',
    )
  }

  chapters.sort((a, b) => a.number - b.number)
  return { title, url: mangaUrl, site: 'mangadex.org', coverUrl, chapters }
}

/**
 * Resolve the list of full-quality page image URLs for a MangaDex chapter.
 * `chapterApiUrl` must be the at-home server endpoint
 *   `https://api.mangadex.org/at-home/server/{chapterId}`
 * (which is exactly what `parseMangaDex()` puts in Chapter.url).
 *
 * Returns an array of `{baseUrl}/data/{hash}/{filename}` URLs — full quality,
 * since the downstream pipeline re-encodes with sharp anyway.
 *
 * Throws MangaDexError on any failure.
 */
export async function getMangaDexChapterImages(
  chapterApiUrl: string,
): Promise<string[]> {
  const json = await mdFetch(chapterApiUrl)
  if (json?.result !== 'ok' || !json?.baseUrl || !json?.chapter) {
    throw new MangaDexError(
      'http_error',
      'MangaDex at-home server did not return a valid chapter payload.',
    )
  }
  const baseUrl: string = json.baseUrl
  const hash: string = json.chapter.hash
  const files: string[] = Array.isArray(json.chapter.data) ? json.chapter.data : []
  if (!files.length) {
    throw new MangaDexError(
      'no_chapters',
      'MangaDex at-home server returned an empty page list for this chapter.',
    )
  }
  return files.map((f) => `${baseUrl}/data/${hash}/${f}`)
}

export { BROWSER_HEADERS }
