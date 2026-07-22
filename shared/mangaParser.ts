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
): Promise<{ html: string; finalUrl: string; status: number; headers: Headers }> {
  const headers: Record<string, string> = { ...BROWSER_HEADERS }
  if (referer) headers['Referer'] = referer
  if (session) {
    if (session.userAgent) headers['User-Agent'] = session.userAgent
    const cookieStr = session.cookies.map((c) => `${c.name}=${c.value}`).join('; ')
    if (cookieStr) headers['Cookie'] = cookieStr
  }
  const res = await fetch(url, {
    headers,
    redirect: 'follow',
  })
  const html = await res.text()
  return { html, finalUrl: res.url || url, status: res.status, headers: res.headers }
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
      coverUrl =
        el.attr('content') || el.attr('data-src') || el.attr('data-lazy-src') || el.attr('src')
      if (coverUrl) {
        coverUrl = resolveUrl(coverUrl, finalUrl)
        break
      }
    }
  }

  // Chapters — broad selector set covering WP Manga + Madara + custom themes.
  const selectors = [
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

  const seen = new Set<string>()
  const chapters: Chapter[] = []

  for (const selector of selectors) {
    const links = $(selector)
    if (!links.length) continue
    links.each((_, el) => {
      const a = $(el)
      let href = a.attr('href') || ''
      const t = a.text().trim()
      if (!href || !t) return
      href = resolveUrl(href, finalUrl)
      if (seen.has(href)) return
      if (/\/(manga|novel|author|genre|tag|page|category|comment|user|login|register)\b/i.test(href)) return
      if (t.length < 2) return
      seen.add(href)
      chapters.push({ url: href, title: t, number: chapterNumberFromTitle(t) })
    })
    if (chapters.length) break
  }

  const byNum = new Map<number, Chapter>()
  for (const ch of chapters) {
    if (!byNum.has(ch.number)) byNum.set(ch.number, ch)
  }
  const sorted = Array.from(byNum.values()).sort((a, b) => a.number - b.number)

  return { title, url: finalUrl, site, coverUrl, chapters: sorted }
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
        const src =
          img.attr('data-src') ||
          img.attr('data-lazy-src') ||
          img.attr('data-cfsrc') ||
          img.attr('src')
        if (!src) return
        const abs = resolveUrl(src, finalUrl)
        if (isValidChapterImage(abs)) images.push(abs)
      })
      if (images.length) break
    }
  }

  return Array.from(new Set(images))
}

export { BROWSER_HEADERS }
export type { ParseOutcome }
