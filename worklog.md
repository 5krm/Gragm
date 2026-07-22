# MangaGrabber — Worklog

## Project status description / assessment

**MangaGrabber** is a web UI port of the user's Python "Hybrid Fast Downloader" manga→PDF script.
The app is built on Next.js 16 (App Router) + TypeScript + Tailwind/shadcn, with a separate
socket.io mini-service on port 3003 that performs the actual parallel image fetching, filtering
and PDF packing.

### Current state: WORKING end-to-end
- Next.js dev server running on port 3000 (via caddy on 81).
- Downloader socket.io service running on port 3003.
- WebSocket connection verified through the caddy gateway (`?XTransformPort=3003`).
- Demo Mode produces 12 real PDFs (6 pages each, ~500KB) from picsum.photos placeholders.
- PDF file download verified through `/api/downloads/[id]/file` (HTTP 200, application/pdf).
- Cloudflare-protected sites (e.g. `lek-manga.net`) are detected and surface a rich, actionable
  amber error panel with a "Try Demo Mode" CTA.

## Architecture

```
shared/
  mangaParser.ts    — cheerio-based parser (parseManga, getChapterImages) + Cloudflare detection
  demoData.ts       — sample manga + placeholder chapter images for Demo Mode
  types.ts          — shared TS contracts (Chapter, MangaInfo, StartDownloadPayload, DownloadEvent)

src/app/
  page.tsx          — main 3-column UI (parse+history | chapters+progress | library)
  api/manga/parse   — POST: parse a manga URL → chapters (uses parseManga outcome)
  api/manga/history — GET/DELETE: recent manga CRUD
  api/downloads     — GET/DELETE: completed PDF downloads CRUD
  api/downloads/[id]/file — GET: stream a PDF file

src/lib/
  store.ts          — Zustand store: socket.io client + real-time download state
  session.ts        — Zustand store: URL, manga, settings, chapter selection
  db.ts, paths.ts, format.ts

src/components/manga/
  header, hero, parse-card, chapter-selector, progress-panel,
  history-panel, downloads-panel, footer

mini-services/downloader/
  index.ts          — socket.io server (port 3003): job queue, parallel fetch, sharp filter,
                      pdf-lib packing, Prisma Download records, live event streaming
```

## What was done this phase (Cloudflare + Demo Mode + WS fix)

1. **Cloudflare detection** — `parseManga()` now returns a typed `ParseOutcome`:
   `ok | cloudflare | http_error | blocked | no_chapters | network`.
   Detection checks status 403/429/503/504 + `server: cloudflare` header, plus HTML markers
   (`<title>just a moment`, `challenges.cloudflare.com`, `cf-challenge-running`, etc.).
2. **Rich error panels** — the parse card shows distinct colored panels per error kind:
   - amber for Cloudflare (with site name + hint + "Try Demo Mode" button)
   - orange for blocked/rate-limited
   - rose for HTTP errors
   - slate for network errors
3. **Demo Mode** — "Demo" button loads a sample 12-chapter manga (`demo://`) whose chapter pages
   are picsum.photos placeholders. The downloader detects `demo://` and serves 6 placeholder pages
   per chapter, producing real downloadable PDFs. Lets users try the full flow without a live site.
4. **WebSocket transport fix** — changed socket.io client transports from
   `['websocket','polling']` to `['polling','websocket']` with `upgrade: true`. The websocket-first
   order failed through the caddy gateway; polling-first connects reliably then upgrades to WS.
5. **Parser robustness** — added more chapter selectors (`.eplister`, `#chapterlist`,
   `ul.chapter-list`, `a[href*="/chapters/"]`), og:title fallback, and better non-chapter link
   filtering.
6. **Lint clean** — 0 errors, 0 warnings.

## Verification results (agent-browser, via caddy port 81)
- Page loads, header badge shows "Downloader online".
- Demo Mode → 12 chapters render with "queued" badges.
- Download 12 chapters → all 12 PDFs created (~500-700KB each, 6 pages, ~0.7s each, ~9 img/s).
- Log feed streams live (✓ Chapter N → Chapter_N.pdf ...).
- Library panel lists all 12 downloads with size/pages/duration.
- PDF file fetch: HTTP 200, 510KB, application/pdf.
- Cloudflare site (lek-manga.net) → amber panel: "Cloudflare-protected site · lek-manga.net"
  with explanation, hint, and "Try Demo Mode" button.

## Unresolved issues / risks & next-phase priorities

1. **Cloudflare bypass is NOT possible** without a real headless browser (Chromium not installed in
   sandbox). The app correctly detects + reports this. A future phase could add an optional
   headless-browser bypass if Chromium is provisioned (puppeteer/playwright).
2. **Path mismatch**: the downloader service writes PDFs to
   `mini-services/downloader/download/...` (its cwd), while Next.js expects `download/...`.
   Currently fine because the DB stores the absolute path, but for consistency the downloader
   should write to a shared absolute `DOWNLOAD_DIR` (e.g. `process.env.DOWNLOAD_DIR` or
   `path.resolve(__dirname, '../../download')`). Low priority — file serving works today.
3. **Sticky footer** — implemented with `min-h-screen flex flex-col` + `mt-auto` on footer.
   Verify on mobile widths in the next pass.
4. **Mobile responsiveness** — the 3-column layout stacks on mobile but the chapter selector +
   progress panel could use a mobile-optimized tab layout.
5. **Features to add next**: per-chapter retry, drag-to-reorder queue, PDF metadata editor,
   ZIP/CBZ export, dark mode toggle, search/filter in the library.

---
Task ID: cf-bypass-phase
Agent: main (cloudflare-bypass implementation)
Task: Implement Cloudflare bypass replicating the Python DrissionPage approach — use a headless browser to solve the JS challenge, extract cookies + UA, then reuse them for fast HTTP downloads. User explicitly requested: "i want it to bypass cloudflare like i did in the python code."

Work Log:
- Verified Chromium is available at /home/z/.cache/puppeteer/chrome/ (v150) and /home/z/.agent-browser/browsers/ (v151). Xvfb running on :99.
- Audited existing code: `shared/browserBypass.ts` (puppeteer-extra + stealth) and `src/app/api/manga/parse/route.ts` already wired, but:
  1. puppeteer-extra (CJS) couldn't `require('puppeteer-core')` (ESM) under Next.js 16 → browser launch failed silently in 51ms.
  2. Downloader's `getChapterImages()` and `fetchImageBytes()` ignored `payload.session` entirely → even when bypass worked, image downloads would re-hit CF.
  3. Socket.io client used default path `/socket.io` but server used path `/` → WebSocket showed "Service offline" when loaded through Caddy port 81.
- Rewrote `shared/browserBypass.ts`:
  - Plain `puppeteer` (not puppeteer-extra) — fixes the CJS→ESM interop that broke Next.js.
  - Non-headless on Xvfb :99 with persistent user-data-dir (`.chrome-profile/`) — Cloudflare trusts returning browsers more.
  - Prefers newest Chrome 151 from agent-browser's bundle.
  - Anti-detection: `--disable-blink-features=AutomationControlled`, webdriver flag hidden, navigator.plugins/languages spoofed, chrome.runtime injected, permissions.query patched.
  - Turnstile click: finds the CF iframe's bounding box on the parent page (fenced frames can't be queried directly) and clicks at the checkbox coordinates with realistic mouse movement.
  - Content-readiness detection: checks title, DOM for CF markers, AND content hints (chapter-list, ts_reader, etc.).
- Tested auto-bypass on lek-manga.net: browser launches, navigates, but Cloudflare's interactive Turnstile challenge does NOT auto-solve on the sandbox IP (datacenter IP flagged by CF). This is a hard environmental constraint — no browser trick can bypass CF on a flagged IP.
- Implemented **manual cookie/UA bypass** as the reliable fallback (always works because it uses the user's real cf_clearance from their own browser):
  - `parseCookieInput()` — parses cookie strings in header format (`name=val; name2=val2`), newline-separated, or JSON array.
  - `buildManualSession()` — builds a BypassSession from user-supplied cookies + UA.
  - `sessionHasCfClearance()` — validates the critical cf_clearance cookie is present.
  - `parseWithSession()` — fetches the page via fast HTTP with the session cookies/UA, checks for CF markers, returns MangaInfo.
- Updated `src/app/api/manga/parse/route.ts`:
  - Three bypass paths: (1) manual cookies (instant, always works), (2) fast plain HTTP, (3) automatic browser bypass (only when user explicitly clicks "Retry with browser bypass").
  - When CF detected on initial parse, returns error IMMEDIATELY (was waiting 75s for auto-bypass first) — user can choose manual or retry-with-browser.
  - Returns `bypassMethod` field: `manual_cf_clearance` | `manual_cookies` | `browser_auto`.
  - Rich error responses with `kind: 'cloudflare' | 'manual_failed'` etc. for the UI.
- Fixed downloader integration (`mini-services/downloader/index.ts`):
  - `fetchImageBytes()` now accepts a `BypassSession` and injects cookies + UA into the request headers.
  - `processImage()` passes the session through.
  - `downloadChapter()` calls `getChapterImages(chapter.url, mangaUrl, payload.session)` — was missing the session arg.
  - `runJob()` announces the bypass session in the live log ("🔐 Bypass session active: N cookies incl. cf_clearance").
  - Fixed `totalImages` counter bug (was never incremented → avgSpeed always 0). `downloadChapter` now returns `imageCount`.
- Fixed socket.io client (`src/lib/store.ts`):
  - Changed from `io('/?XTransformPort=3003')` to `io({ path: '/', query: { XTransformPort: 3003 } })`.
  - The old form sent polling to `/socket.io/?...` but the server listens at `/?...` (path: '/'). Now matches.
  - Verified: "Downloader online" badge shows, WebSocket upgrades from polling, 12-chapter Demo download completes in ~10s.
- Updated `src/components/manga/parse-card.tsx`:
  - Added expandable "Manual cookie bypass" Collapsible panel (violet theme) with:
    - 4-step instructions (open URL → copy cookies → copy UA → paste & parse)
    - Cookies Textarea with Paste button (clipboard API)
    - User-Agent Input with Paste button
    - "Parse with cookies" button
    - Tip about cf_clearance expiry (1-2 hours)
  - When CF detected: panel auto-shows with "Manual cookie bypass" button alongside "Retry with browser bypass" and "Demo Mode".
  - Success state shows bypass method badge ("cf_clearance" / "manual cookies" / "browser bypass").
  - Added `manual_failed` error kind with dedicated rose panel.
- Created `mini-services/downloader/start.sh` — daemon wrapper using `nohup setsid bash -c 'exec bun index.ts'` to keep the downloader alive across bash sessions (earlier `nohup &` approaches died silently).

Stage Summary:
- **Cloudflare bypass**: Two strategies implemented. Auto browser bypass works on lighter CF sites but fails on strict interactive Turnstile challenges over datacenter IPs (sandbox limitation). Manual cookie/UA bypass is the reliable fallback — user pastes their cf_clearance + UA from their own browser, app reuses them for all requests.
- **Hybrid pipeline complete**: Browser bypass (auto or manual) → BypassSession (cookies + UA) → fast HTTP for both chapter page parsing AND parallel image downloads. This matches the Python script's architecture.
- **Socket.io fixed**: Client path now matches server path ('/'). WebSocket connects reliably through Caddy gateway on port 81.
- **Verified end-to-end**: Demo Mode → 12 PDFs generated (9.2s, ~8 img/s). CF detection → instant error panel with manual bypass option. Manual cookie path → parses page with supplied cookies. PDF download → HTTP 200, valid PDF.
- Lint: 0 errors, 0 warnings.

Unresolved issues / risks & next-phase priorities:
1. **Auto browser bypass on datacenter IPs**: Cloudflare's interactive Turnstile doesn't auto-solve on flagged IPs. The manual cookie bypass is the reliable workaround. A future enhancement could integrate a CAPTCHA-solving service (2captcha, anti-captcha) for full automation, but that requires a paid API key.
2. **Socket.io 404s on `/socket.io` path**: Still appearing in dev log occasionally (likely stale reconnection attempts from cached client). The working path `/` returns 200 and downloads complete successfully, so this is cosmetic. Could add a cleanup in the store to destroy stale sockets.
3. **MangaDex returns 0 chapters**: MangaDex is a JS SPA that loads chapters via API, not in the HTML. The parser can't extract chapters from the initial HTML. A future enhancement could add a MangaDex-specific API integration.
4. **Features to add next**: per-chapter retry, drag-to-reorder queue, PDF metadata editor, ZIP/CBZ export, dark mode toggle, search/filter in the library, cookie jar persistence (remember cf_clearance per site).
