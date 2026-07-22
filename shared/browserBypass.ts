/**
 * Cloudflare-bypass module — the "browser" half of the hybrid downloader.
 *
 * Mirrors the Python HybridFastDownloader: a real Chromium (via puppeteer)
 * navigates to the target URL, waits for Cloudflare's "Just a moment…" challenge
 * to clear, then returns the final HTML plus the cookies + User-Agent that the
 * fast-HTTP image downloader can reuse.
 *
 * Two bypass strategies:
 *   1. **Automatic** (`bypassCloudflare`) — launches a headless Chromium on the
 *      Xvfb display, waits for the managed/interactive challenge to clear, and
 *      extracts the resulting cookies + UA. Works on sites with lighter CF
 *      protection. Strict sites (interactive Turnstile on datacenter IPs) may
 *      not auto-solve.
 *   2. **Manual** (`buildManualSession`) — the user supplies a `cf_clearance`
 *      cookie + User-Agent string copied from their own browser (where they
 *      solved the challenge manually on their home IP). This always works
 *      because it reuses the user's real Cloudflare clearance.
 *
 * Implementation notes:
 * - Uses plain `puppeteer` (not `puppeteer-extra`) because `puppeteer-extra`
 *   is CommonJS and tries to `require('puppeteer-core')` which is ESM-only —
 *   this breaks under Next.js 16 server bundling.
 * - Runs **non-headless** on a virtual X display (Xvfb :99). Cloudflare's
 *   Turnstile challenge is far more likely to pass on a "real" browser window
 *   than on `headless: 'new'`. Anti-automation tricks (webdriver flag hiding,
 *   languages/plugins spoofing, native UA) are applied via evaluateOnNewDocument.
 * - The browser is recycled across requests (10-min lifetime) to amortise the
 *   ~1s launch cost.
 */
import type { Cookie, BypassSession } from '@shared/types'
import fs from 'fs'
import path from 'path'

export interface BypassResult {
  html: string
  finalUrl: string
  title: string
  cookies: Cookie[]
  userAgent: string
  durationMs: number
}

export type BypassStage =
  | 'launching'
  | 'navigating'
  | 'waiting_cf'
  | 'extracting'
  | 'done'
  | 'failed'

export interface BypassProgress {
  stage: BypassStage
  message: string
  attempt?: number
}

const CF_TITLE_PATTERN =
  /just a moment|cloudflare|attention required|checking your browser|please wait|ddos protection| verifying you are human/i

/** Markers in the rendered DOM that indicate the real content has loaded. */
const CONTENT_READY_HINTS = [
  'chapter-list', 'chapterlist', 'wp-manga-chapter', 'listing-chapters',
  'eplister', 'manga-chapters', 'chapters-list', 'chapter-listing',
  'reading-content', 'ts_reader', 'chapter_preloaded_images',
]

function cookieHeader(cookies: Cookie[]): string {
  return cookies.map((c) => `${c.name}=${c.value}`).join('; ')
}

function normalizePuppeteerCookies(raw: any[]): Cookie[] {
  const out: Cookie[] = []
  for (const c of raw || []) {
    if (!c || !c.name) continue
    out.push({
      name: c.name,
      value: c.value,
      domain: c.domain || '',
      path: c.path || '/',
      expires: typeof c.expires === 'number' ? c.expires : undefined,
      httpOnly: !!c.httpOnly,
      secure: !!c.secure,
      sameSite: (c.sameSite as Cookie['sameSite']) || 'Lax',
    })
  }
  return out
}

let _browserPromise: Promise<any> | null = null
let _browserLaunchTs = 0
const BROWSER_MAX_AGE_MS = 10 * 60 * 1000

async function getBrowser(): Promise<any> {
  // Lazy-import so plain-HTTP sites never load puppeteer.
  const puppeteer = await import('puppeteer')

  const now = Date.now()
  if (_browserPromise && now - _browserLaunchTs < BROWSER_MAX_AGE_MS) {
    try {
      const b = await _browserPromise
      if (b && b.connected) return b
    } catch {
      // fall through to relaunch
    }
  }

  _browserLaunchTs = now

  // Prefer the newest Chrome available on the system — try agent-browser's
  // Chrome (151), then puppeteer's bundled Chrome (150), then playwright's.
  const candidates = [
    '/home/z/.agent-browser/browsers/chrome-151.0.7922.34/chrome',
  ]
  let executablePath = await puppeteer.executablePath()
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) {
        executablePath = c
        break
      }
    } catch {}
  }

  // Persistent user-data-dir — Cloudflare trusts "returning" browsers more
  // than fresh profiles. Re-using the same profile also lets cf_clearance
  // cookies persist across runs.
  const profileDir = path.resolve(process.cwd(), '.chrome-profile')
  try { fs.mkdirSync(profileDir, { recursive: true }) } catch {}

  // Launch non-headless on Xvfb :99 — Cloudflare's Turnstile passes much more
  // reliably on a real browser window than under headless.
  _browserPromise = puppeteer.launch({
    headless: false,
    protocol: 'cdp',
    executablePath,
    userDataDir: profileDir,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-blink-features=AutomationControlled',
      '--disable-features=IsolateOrigins,site-per-process',
      '--disable-gpu',
      '--window-size=1366,900',
      '--lang=en-US,en',
      '--disable-infobars',
      '--no-first-run',
      '--no-default-browser-check',
    ],
    defaultViewport: { width: 1366, height: 900 },
    ignoreDefaultArgs: ['--enable-automation'],
  })
  return _browserPromise
}

async function isPageReady(page: any): Promise<{ ready: boolean; title: string; reason: string }> {
  let title = ''
  try {
    title = await page.title()
  } catch {
    title = ''
  }
  if (CF_TITLE_PATTERN.test(title)) {
    return { ready: false, title, reason: 'cf_title' }
  }
  // Also check the DOM for CF markers (some sites keep the title clean but show a CF interstitial).
  try {
    const bodyText = await page.evaluate(() => {
      const t = (document.body?.innerText || '').slice(0, 2000).toLowerCase()
      const html = document.documentElement.outerHTML.slice(0, 4000).toLowerCase()
      return { t, html }
    })
    if (
      bodyText.t.includes('checking your browser') ||
      bodyText.t.includes('verifying you are human') ||
      bodyText.t.includes('please wait') ||
      bodyText.html.includes('cf-challenge-running') ||
      bodyText.html.includes('/cdn-cgi/challenge-platform/') ||
      bodyText.html.includes('challenges.cloudflare.com')
    ) {
      return { ready: false, title, reason: 'cf_dom' }
    }
    // Heuristic: look for content markers that suggest the real page rendered.
    const hasContent = CONTENT_READY_HINTS.some((h) => bodyText.html.includes(h))
    if (hasContent) return { ready: true, title, reason: 'content' }
  } catch {
    // ignore
  }
  // If neither CF markers nor content markers, fall back to title check only.
  return { ready: !CF_TITLE_PATTERN.test(title), title, reason: 'neutral' }
}

/**
 * Navigate to `url` with a real browser, waiting for any Cloudflare challenge
 * to clear. Reports progress via `onProgress`. Returns the page HTML, cookies
 * and User-Agent on success, or null if the challenge did not clear.
 *
 * NOTE: On datacenter IPs (e.g. cloud sandboxes), Cloudflare's interactive
 * Turnstile challenge may not auto-solve. In that case, use `buildManualSession`
 * to let the user supply their own cf_clearance cookie.
 */
export async function bypassCloudflare(
  url: string,
  opts: { timeoutMs?: number; onProgress?: (p: BypassProgress) => void } = {},
): Promise<BypassResult | null> {
  const timeoutMs = opts.timeoutMs ?? 60000
  const onProgress = opts.onProgress ?? (() => {})
  const start = Date.now()

  // Ensure Xvfb is reachable. We rely on the host running Xvfb :99 — if it's
  // missing, fall back to headless (less reliable but still tries).
  const xvfbDisplay = process.env.DISPLAY || ':99'
  const prevDisplay = process.env.DISPLAY
  if (!prevDisplay) process.env.DISPLAY = xvfbDisplay

  onProgress({ stage: 'launching', message: 'Launching headless browser…' })
  let browser: any
  try {
    browser = await getBrowser()
  } catch (e: any) {
    onProgress({ stage: 'failed', message: `Browser launch failed: ${e?.message || e}` })
    if (!prevDisplay) process.env.DISPLAY = prevDisplay
    return null
  }

  onProgress({ stage: 'navigating', message: 'Opening page (browser will solve the challenge)…' })
  let page: any
  try {
    page = await browser.newPage()
    await page.setExtraHTTPHeaders({
      'Accept-Language': 'en-US,en;q=0.9',
    })
    // Hide automation flags.
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined })
      // @ts-ignore
      Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] })
      // @ts-ignore
      Object.defineProperty(navigator, 'plugins', {
        get: () => [1, 2, 3, 4, 5],
      })
      // @ts-ignore
      window.chrome = { runtime: {} }
      // @ts-ignore
      const originalQuery = window.navigator.permissions?.query
      if (originalQuery) {
        // @ts-ignore
        window.navigator.permissions.query = (parameters: any) =>
          parameters.name === 'notifications'
            ? Promise.resolve({ state: Notification.permission })
            : originalQuery(parameters)
      }
    })
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs }).catch(() => {})
  } catch (e: any) {
    onProgress({ stage: 'failed', message: `Navigation failed: ${e?.message || e}` })
    try { await page?.close() } catch {}
    if (!prevDisplay) process.env.DISPLAY = prevDisplay
    return null
  }

  // Wait a moment for the CF interstitial to render before we start polling.
  await new Promise((r) => setTimeout(r, 2500))

  onProgress({ stage: 'waiting_cf', message: 'Waiting for Cloudflare challenge to clear…' })
  const deadline = Date.now() + timeoutMs
  let attempt = 0
  let title = ''
  let lastReason = ''
  while (Date.now() < deadline) {
    attempt++
    const status = await isPageReady(page)
    title = status.title
    lastReason = status.reason
    if (status.ready) {
      break
    }

    // Try to locate and click the Cloudflare Turnstile checkbox. The widget
    // is inside a fenced frame so we can't reach its DOM — but we CAN find
    // the <iframe> element on the parent page and click at its on-screen
    // coordinates.
    try {
      const box: any = await page.evaluate(() => {
        const ifr = Array.from(document.querySelectorAll('iframe')).find((i) =>
          (i.src || '').includes('challenges.cloudflare.com') ||
          (i.src || '').includes('turnstile'),
        )
        if (!ifr) return null
        const r = ifr.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height }
      })
      if (box && box.w > 0) {
        const clickX = box.x + 28 + Math.floor(Math.random() * 6)
        const clickY = box.y + 32 + Math.floor(Math.random() * 6)
        await page.mouse.move(clickX - 100, clickY - 50, { steps: 10 })
        await new Promise((r) => setTimeout(r, 200 + Math.random() * 300))
        await page.mouse.move(clickX, clickY, { steps: 12 })
        await new Promise((r) => setTimeout(r, 300 + Math.random() * 200))
        await page.mouse.click(clickX, clickY)
      }
    } catch {}

    // Occasionally scroll to mimic a real user.
    if (attempt % 3 === 0) {
      try {
        await page.evaluate(() => window.scrollBy(0, 100 + Math.random() * 150))
      } catch {}
    }

    onProgress({
      stage: 'waiting_cf',
      message: `Bypassing Cloudflare… (attempt ${attempt}, ${lastReason})`,
      attempt,
    })
    await new Promise((r) => setTimeout(r, 2500))
  }

  // Final check.
  const final = await isPageReady(page)
  title = final.title
  const passed = final.ready

  if (!passed) {
    onProgress({ stage: 'failed', message: `Cloudflare challenge did not clear in time (last: ${final.reason}).` })
    try { await page.close() } catch {}
    if (!prevDisplay) process.env.DISPLAY = prevDisplay
    return null
  }

  onProgress({ stage: 'extracting', message: 'Challenge cleared — extracting page content, cookies & User-Agent…' })

  let html = ''
  let finalUrl = url
  let userAgent = ''
  let rawCookies: any[] = []
  try {
    // Give the page a brief moment for any post-challenge JS to render chapter lists.
    await new Promise((r) => setTimeout(r, 1500))
    html = await page.content()
    finalUrl = page.url() || url
    userAgent = await page.evaluate(() => navigator.userAgent)
    rawCookies = await page.cookies()
  } catch (e: any) {
    onProgress({ stage: 'failed', message: `Failed to read page: ${e?.message || e}` })
    try { await page.close() } catch {}
    if (!prevDisplay) process.env.DISPLAY = prevDisplay
    return null
  }

  try { await page.close() } catch {}
  if (!prevDisplay) process.env.DISPLAY = prevDisplay

  onProgress({ stage: 'done', message: `Cloudflare bypassed (${title.slice(0, 60)}, ${rawCookies.length} cookies).` })
  return {
    html,
    finalUrl,
    title,
    cookies: normalizePuppeteerCookies(rawCookies),
    userAgent,
    durationMs: Date.now() - start,
  }
}

/**
 * Parse a cookie string in any common format into a Cookie[] array.
 * Accepts:
 *   - "name1=value1; name2=value2" (header format)
 *   - "name1=value1\nname2=value2" (one per line)
 *   - JSON array of cookie objects
 */
export function parseCookieInput(input: string): Cookie[] {
  const trimmed = input.trim()
  if (!trimmed) return []
  // JSON array form
  if (trimmed.startsWith('[')) {
    try {
      const arr = JSON.parse(trimmed)
      return normalizePuppeteerCookies(arr)
    } catch {}
  }
  // Split on ; or newline
  const parts = trimmed.split(/[;\n]/).map((s) => s.trim()).filter(Boolean)
  const out: Cookie[] = []
  for (const p of parts) {
    const eq = p.indexOf('=')
    if (eq < 0) continue
    const name = p.slice(0, eq).trim()
    const value = p.slice(eq + 1).trim()
    if (name) out.push({ name, value, path: '/', sameSite: 'Lax' })
  }
  return out
}

/**
 * Build a BypassSession from user-supplied cookies + User-Agent.
 * Use this when the automatic browser bypass fails — the user opens the site
 * in their own browser, solves the challenge once, and copies the cf_clearance
 * cookie + their UA into the app. This always works because it reuses the
 * user's real Cloudflare clearance on their real IP.
 */
export function buildManualSession(
  cookies: Cookie[],
  userAgent: string,
): BypassSession {
  return {
    cookies,
    userAgent: userAgent || defaultUserAgent(),
    capturedAt: new Date().toISOString(),
  }
}

/** Validate that a BypassSession has the critical cf_clearance cookie. */
export function sessionHasCfClearance(session: BypassSession): boolean {
  return session.cookies.some((c) => c.name === 'cf_clearance' && c.value)
}

/** A reasonable default User-Agent matching the bundled Chromium. */
export function defaultUserAgent(): string {
  return 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36'
}

/** Build a Cookie header string from a cookie list. */
export { cookieHeader }

/** Recycle the persistent browser (called periodically). */
export async function closeBrowser(): Promise<void> {
  if (_browserPromise) {
    try {
      const b = await _browserPromise
      await b.close()
    } catch {}
    _browserPromise = null
    _browserLaunchTs = 0
  }
}
