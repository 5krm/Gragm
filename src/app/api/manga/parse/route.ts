import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import {
  parseManga,
  extractMangaFromHtml,
  getChapterImages,
  isMangaDexUrl,
  parseMangaDex,
  MangaDexError,
  hasMadaraAjaxPlaceholder,
  fetchMadaraAjaxChapters,
  extractChaptersFromHtml,
} from '@shared/mangaParser'
import {
  bypassCloudflare,
  parseCookieInput,
  buildManualSession,
  sessionHasCfClearance,
  defaultUserAgent,
} from '@shared/browserBypass'
import type { MangaInfo, BypassSession } from '@shared/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 180

// POST /api/manga/parse
// Body: {
//   url: string,
//   forceBrowser?: boolean,      // skip plain HTTP, go straight to browser bypass
//   manualCookies?: string,      // raw cookie header string from user's browser
//   manualUserAgent?: string,    // UA matching the user's browser
// }
//
// Hybrid strategy:
//   1. If manualCookies supplied → build a BypassSession and parse via fast HTTP
//      with those cookies (most reliable for strict CF sites).
//   2. Else try fast plain-HTTP fetch.
//   3. If Cloudflare / blocked is detected (or forceBrowser set), launch a
//      headless browser to bypass the challenge and reuse the resulting
//      cookies + UA for the parser.
export async function POST(req: Request) {
  let body: any = {}
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const url: string | undefined = body?.url
  const forceBrowser: boolean = !!body?.forceBrowser
  const manualCookies: string | undefined = body?.manualCookies
  const manualUserAgent: string | undefined = body?.manualUserAgent
  if (!url || !/^https?:\/\//i.test(url)) {
    return NextResponse.json({ error: 'A valid http(s) manga URL is required.' }, { status: 400 })
  }

  // --- Path 0: MangaDex API integration ---
  // MangaDex is a JS SPA — the HTML contains no chapter links. Detect the URL
  // early and use the public REST API at api.mangadex.org instead of cheerio.
  // No Cloudflare / bypass is involved, so this short-circuits every other path.
  if (isMangaDexUrl(url)) {
    try {
      const info = await parseMangaDex(url)
      const manga = await upsertManga(info)
      return NextResponse.json({
        ...info,
        mangaId: manga.id,
        bypassUsed: false,
        bypassMethod: 'mangadex_api',
      })
    } catch (e) {
      if (e instanceof MangaDexError) {
        const status =
          e.kind === 'rate_limited'
            ? 429
            : e.kind === 'not_found' || e.kind === 'invalid_url'
              ? 404
              : e.kind === 'no_chapters'
                ? 200
                : 502
        const kind =
          e.kind === 'rate_limited'
            ? 'rate_limited'
            : e.kind === 'not_found' || e.kind === 'invalid_url'
              ? 'http_error'
              : e.kind === 'no_chapters'
                ? 'no_chapters'
                : 'network'
        const body: Record<string, unknown> = {
          error: e.message,
          kind,
          site: 'mangadex.org',
          detail: e.message,
        }
        if (e.kind === 'no_chapters') {
          // 200 + warning so the UI can still show an empty result nicely.
          body.warning = e.message
          const placeholder: MangaInfo = {
            title: 'MangaDex manga',
            url,
            site: 'mangadex.org',
            coverUrl: null,
            chapters: [],
          }
          const manga = await upsertManga(placeholder)
          return NextResponse.json({ ...placeholder, mangaId: manga.id, ...body }, { status: 200 })
        }
        return NextResponse.json(body, { status })
      }
      return NextResponse.json(
        { error: 'MangaDex parse failed', kind: 'network', detail: String(e) },
        { status: 502 },
      )
    }
  }

  // --- Path 1: manual cookie bypass (always works if cookies are valid) ---
  if (manualCookies && manualCookies.trim()) {
    const cookies = parseCookieInput(manualCookies)
    const ua = manualUserAgent?.trim() || defaultUserAgent()
    const session = buildManualSession(cookies, ua)
    const hasClearance = sessionHasCfClearance(session)

    // Use the session to fetch the page via fast HTTP.
    const info = await parseWithSession(url, session)
    if (info) {
      const manga = await upsertManga(info)
      return NextResponse.json({
        ...info,
        mangaId: manga.id,
        session,
        bypassUsed: true,
        bypassMethod: hasClearance ? 'manual_cf_clearance' : 'manual_cookies',
        warning: hasClearance
          ? undefined
          : 'No cf_clearance cookie found in the pasted cookies — Cloudflare may still block requests. Open the site in your browser, solve the challenge, then copy ALL cookies including cf_clearance.',
      })
    }
    // Manual cookies didn't work — fall through to other strategies.
    return NextResponse.json(
      {
        error: 'Manual cookies did not work',
        kind: 'manual_failed',
        detail:
          'The cookies/User-Agent you supplied did not unlock the page. Make sure you copied the cookies from the same browser session that just solved the Cloudflare challenge, and that the User-Agent matches that browser exactly.',
        hint:
          'In Chrome: open DevTools → Application → Cookies → copy all cookies for the site. Then DevTools → Console → run `navigator.userAgent` and copy the output.',
      },
      { status: 502 },
    )
  }

  // --- Path 2: fast plain HTTP ---
  let outcome = await parseManga(url)

  // Fast path succeeded (or a non-CF error) — return as-is unless caller forced browser.
  if (!forceBrowser && outcome.kind !== 'cloudflare' && outcome.kind !== 'blocked') {
    return finalize(outcome)
  }

  // If CF was detected on the initial parse (forceBrowser=false), return the
  // error immediately so the user can choose: retry with slow browser bypass
  // OR use the instant manual cookie bypass. Don't make them wait 75s.
  if (!forceBrowser && (outcome.kind === 'cloudflare' || outcome.kind === 'blocked')) {
    return finalize(outcome)
  }

  // --- Path 3: automatic browser bypass (only when user explicitly asks) ---
  if (forceBrowser) {
    const bypass = await bypassCloudflare(url, {
      timeoutMs: 75000,
    })
    if (!bypass) {
      // Browser couldn't clear the challenge — return a rich error that
      // directs the user to the manual cookie fallback.
      return NextResponse.json(
        {
          error: 'Cloudflare-protected site',
          kind: 'cloudflare',
          site: new URL(url).hostname,
          detail:
            'The automatic headless-browser bypass could not solve Cloudflare\u2019s interactive challenge. This typically happens on datacenter IPs that Cloudflare flags as suspicious.',
          hint:
            'Open the URL in your own browser, solve the challenge once, then click "Manual cookie bypass" below and paste your cookies + User-Agent. The app will reuse your real Cloudflare clearance to download.',
        },
        { status: 502 },
      )
    }
    const info = extractMangaFromHtml(bypass.html, bypass.finalUrl)
    const session: BypassSession = {
      cookies: bypass.cookies,
      userAgent: bypass.userAgent,
      capturedAt: new Date().toISOString(),
    }
    // Madara AJAX fallback: the headless browser may have captured the page
    // before the AJAX chapter list finished loading. If the placeholder is
    // still empty, fetch the AJAX endpoint with the bypass session.
    if (!info.chapters.length && hasMadaraAjaxPlaceholder(bypass.html)) {
      const ajaxHtml = await fetchMadaraAjaxChapters(bypass.finalUrl, session)
      if (ajaxHtml) {
        const ajaxChapters = extractChaptersFromHtml(ajaxHtml, bypass.finalUrl)
        if (ajaxChapters.length) {
          info.chapters = ajaxChapters
        }
      }
    }
    const manga = await upsertManga(info)
    if (!info.chapters.length) {
      return NextResponse.json(
        {
          ...info,
          mangaId: manga.id,
          session,
          bypassUsed: true,
          bypassMethod: 'browser_auto',
          warning:
            'Browser bypass succeeded but no chapters were detected on the page. The site may use an unsupported layout.',
        },
        { status: 200 },
      )
    }
    return NextResponse.json({
      ...info,
      mangaId: manga.id,
      session,
      bypassUsed: true,
      bypassMethod: 'browser_auto',
    })
  }

  return finalize(outcome)
}

/** Parse a manga URL using a BypassSession (cookies + UA) via fast HTTP. */
async function parseWithSession(url: string, session: BypassSession): Promise<MangaInfo | null> {
  try {
    const headers: Record<string, string> = {
      'User-Agent': session.userAgent,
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
    const cookieStr = session.cookies.map((c) => `${c.name}=${c.value}`).join('; ')
    if (cookieStr) headers['Cookie'] = cookieStr

    const res = await fetch(url, { headers, redirect: 'follow' })
    if (!res.ok) return null
    const html = await res.text()
    // Quick check: did we actually get past Cloudflare?
    const lower = html.slice(0, 4000).toLowerCase()
    if (
      lower.includes('<title>just a moment') ||
      lower.includes('cf-challenge-running') ||
      lower.includes('/cdn-cgi/challenge-platform/') ||
      lower.includes('challenges.cloudflare.com')
    ) {
      return null
    }
    const finalUrl = res.url || url
    const info = extractMangaFromHtml(html, finalUrl)

    // Madara AJAX fallback (same as the plain-HTTP path).
    if (!info.chapters.length && hasMadaraAjaxPlaceholder(html)) {
      const ajaxHtml = await fetchMadaraAjaxChapters(finalUrl, session)
      if (ajaxHtml) {
        const ajaxChapters = extractChaptersFromHtml(ajaxHtml, finalUrl)
        if (ajaxChapters.length) {
          return { ...info, chapters: ajaxChapters }
        }
      }
    }
    return info
  } catch {
    return null
  }
}

async function finalize(outcome: Awaited<ReturnType<typeof parseManga>>) {
  switch (outcome.kind) {
    case 'ok': {
      const manga = await upsertManga(outcome.info)
      return NextResponse.json({ ...outcome.info, mangaId: manga.id })
    }
    case 'no_chapters': {
      const manga = await upsertManga(outcome.info)
      return NextResponse.json(
        {
          ...outcome.info,
          mangaId: manga.id,
          warning:
            'No chapters were detected on this page. Make sure the URL points to the series listing (not a single chapter), or try a different source.',
        },
        { status: 200 },
      )
    }
    case 'cloudflare': {
      return NextResponse.json(
        {
          error: 'Cloudflare-protected site',
          kind: 'cloudflare',
          site: outcome.site,
          detail:
            'This site is protected by Cloudflare. Plain HTTP requests get the "Just a moment…" challenge page instead of the real content.',
          hint:
            'Two options: (1) Click "Retry with browser bypass" to launch a headless browser (slow, ~75s, may fail on datacenter IPs). (2) Click "Manual cookie bypass" and paste your cookies + User-Agent from your own browser — this is instant and always works.',
        },
        { status: 502 },
      )
    }
    case 'blocked': {
      return NextResponse.json(
        { error: 'Request blocked', kind: 'blocked', detail: outcome.detail },
        { status: 403 },
      )
    }
    case 'http_error': {
      return NextResponse.json(
        { error: `HTTP ${outcome.status}`, kind: 'http_error', detail: outcome.detail },
        { status: 502 },
      )
    }
    case 'network': {
      return NextResponse.json(
        { error: 'Network error', kind: 'network', detail: outcome.detail },
        { status: 502 },
      )
    }
  }
}

async function upsertManga(info: MangaInfo) {
  return db.manga.upsert({
    where: { url: info.url },
    update: {
      title: info.title,
      coverUrl: info.coverUrl,
      site: info.site,
      chapterCount: info.chapters.length,
      lastAccessed: new Date(),
    },
    create: {
      title: info.title,
      url: info.url,
      coverUrl: info.coverUrl,
      site: info.site,
      chapterCount: info.chapters.length,
    },
  })
}
