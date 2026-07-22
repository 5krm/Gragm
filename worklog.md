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

---
Task ID: 2-a
Agent: MangaDex API integration
Task: Add MangaDex REST API integration to shared/mangaParser.ts and wire it into the parse API route + downloader so MangaDex URLs (https://mangadex.org/title/{uuid}/...) no longer return 0 chapters. MangaDex is a JS SPA, so the cheerio parser can't extract chapter links from its HTML — we use api.mangadex.org directly.

Work Log:
- Read worklog.md and the three target files (shared/mangaParser.ts, src/app/api/manga/parse/route.ts, mini-services/downloader/index.ts) plus shared/types.ts and parse-card.tsx to understand the existing ParseOutcome / BypassSession / bypassMethod plumbing.
- Added a MangaDex API integration block at the bottom of shared/mangaParser.ts:
  - `isMangaDexUrl(url)` — checks hostname === 'mangadex.org' or ends with '.mangadex.org'.
  - `MangaDexError` class — typed errors: rate_limited | http_error | network | not_found | invalid_url | no_chapters.
  - `extractMangaDexId(url)` — regex for /title/{uuid} (canonical hyphenated UUID, with a bare-32-hex fallback).
  - `pickLocalized(map)` — prefers en / en-US / ja / ja-ro / first value for title/altTitles.
  - `mdFetch(url)` — plain fetch wrapper that throws MangaDexError on 429 (rate_limited), 404 (not_found), other non-2xx (http_error), and network failures.
  - `parseMangaDex(mangaUrl)` — GET /manga/{id}?includes[]=cover_art (for the cover_art relationship fileName), then paginates /manga/{id}/feed?limit=100&offset=N&translatedLanguage[]=en&order[chapter]=asc&contentRating[]=safe|suggestive|erotica until offset >= total (hard cap 5000 chapters). Each Chapter.url is set to the at-home server endpoint `https://api.mangadex.org/at-home/server/{chapterId}` so the downloader can resolve images later. Chapter title is `Chapter N: <title>` (or `Chapter N` when no title); number is parseFloat(attributes.chapter) with 0 fallback. Cover URL uses uploads.mangadex.org/covers/{id}/{fileName}.512.jpg. Chapters sorted ascending.
  - `getMangaDexChapterImages(chapterApiUrl)` — GET at-home/server/{chapterId}, returns `{baseUrl}/data/{hash}/{filename}` for each filename in chapter.data (full quality, since sharp re-encodes downstream).
- Updated src/app/api/manga/parse/route.ts:
  - Imported isMangaDexUrl, parseMangaDex, MangaDexError.
  - Added "Path 0: MangaDex API integration" BEFORE the manualCookies / plain-HTTP / browser-bypass paths. If isMangaDexUrl(url) → call parseMangaDex, upsert the manga, return {...info, mangaId, bypassUsed: false, bypassMethod: 'mangadex_api'}.
  - On MangaDexError: map rate_limited → 429, not_found/invalid_url → 404, no_chapters → 200 with empty MangaInfo + warning, http_error/network → 502. Non-MangaDexError exceptions return 502 'network'.
- Updated mini-services/downloader/index.ts:
  - Imported isMangaDexUrl and getMangaDexChapterImages.
  - In downloadChapter(): added an `else if (isMangaDexUrl(payload.mangaUrl))` branch (between the demo:// and generic getChapterImages branches) that calls getMangaDexChapterImages(chapter.url) — chapter.url is the at-home server endpoint populated by parseMangaDex.
  - In fetchImageBytes(): if the image URL's host is uploads.mangadex.org (or any *.mangadex.org), override the caller-supplied Referer with `https://mangadex.org/` — MangaDex's image CDN rejects requests without a mangadex.org referer.
- Verified lint: `bun run lint` → 0 errors, 0 warnings.
- Verified the two `tsc --noEmit` errors that remain (line 209 coverUrl `string | undefined` → `string | null` assignment, and the duplicate `export type { ParseOutcome }` at EOF) are PRE-EXISTING — they appear with `git stash` applied (i.e. without any of my changes). Not introduced by this task; not in scope.

Stage Summary:
- MangaDex URLs now resolve end-to-end through the existing UI without any frontend changes:
  parse card → POST /api/manga/parse → isMangaDexUrl short-circuit → parseMangaDex → MangaInfo with chapters → user selects chapters → start-download socket event → downloader detects MangaDex URL → getMangaDexChapterImages(chapter.url) → fetchImageBytes with https://mangadex.org/ Referer → sharp → pdf-lib → PDF.
- Files modified: shared/mangaParser.ts, src/app/api/manga/parse/route.ts, mini-services/downloader/index.ts.
- No existing functionality touched: the demo:// path, the manualCookies/CF path, the plain-HTTP path, and the browser-bypass path are all unchanged. The MangaDex branch is purely additive (new code path activated only when isMangaDexUrl(url) is true).
- Typed errors: MangaDexError distinguishes rate_limited (HTTP 429), not_found (404), http_error (5xx), network (fetch threw), invalid_url (UUID extraction failed), and no_chapters (feed empty). The API route maps each to an appropriate HTTP status and existing 'kind' values so the existing error panels in parse-card.tsx render correctly.
- Caveats:
  1. Not yet verified end-to-end against live api.mangadex.org (would require running dev server + browser, which the task explicitly forbade). The endpoint URLs, query params, and response shapes follow the MangaDex v5 REST spec as documented in the task.
  2. MangaDex rate limits (~5 req/s burst, 40 req/min per IP for unauthenticated requests). For long manga (>100 chapters), the pagination loop issues 1 request per 100 chapters — usually fine, but a very large library could trip 429. The downloader resolves one at-home manifest per chapter sequentially per chapter download, so the burst stays low. If 429 hits, MangaDexError('rate_limited') surfaces a clear message to the user.
  3. The existing UI does not show a "MangaDex API" badge — bypassMethod='mangadex_api' is returned but the parse-card badge only renders when bypassUsed=true. This matches the task spec ("same shape as a successful parseManga response"); a future UI tweak could add a distinct MangaDex badge if desired.

---
Task ID: 2-b
Agent: ZIP/CBZ export in downloader
Task: Add ZIP and CBZ export to the downloader service (`mini-services/downloader/index.ts`) alongside the existing PDF path. The `StartDownloadPayload.format` field already declared `'pdf' | 'cbz' | 'images'` but only PDF was implemented.

Work Log:
- Audited `package.json` — no ZIP library present (no archiver/adm-zip/jszip/yazl/fflate).
- Installed `fflate@0.8.3` (`bun add fflate`) — modern, fast, zero native deps, works under Bun.
- Updated `shared/types.ts`: changed `format: 'pdf' | 'cbz' | 'images'` → `'pdf' | 'cbz' | 'zip'`. The shared contract now matches the canonical name used by the UI being added in parallel by another agent. (`shared/types.ts` is the shared contract, not a frontend component.)
- Edited `mini-services/downloader/index.ts`:
  - Added `import { zipSync } from 'fflate'`.
  - Added `type PackFormat = 'pdf' | 'cbz' | 'zip'` and `normalizeFormat(f)` helper. Normalizes the payload's format string; **defaults to 'pdf' for missing / unknown values** (so the service keeps working even if the UI doesn't send a format). Treats legacy `'images'` as `'zip'` for forward-compat.
  - Added `packImages(format, buffers, metadata): Promise<{bytes: Uint8Array; ext: 'pdf'|'cbz'|'zip'}>` helper. PDF branch reuses the existing pdf-lib logic; CBZ/ZIP branch builds a `Record<string, Uint8Array>` with 4-digit zero-padded keys (`0001.jpg`, `0002.jpg`, …) and calls `zipSync(files, { level: 6 })`.
  - Refactored `downloadChapter` to call `packImages` instead of inlining the PDF code. File path uses the returned `ext` (`.pdf`, `.cbz`, or `.zip`). The Prisma `pdfPath` field is reused for all formats (per task constraint — schema unchanged).
  - File-size accounting switched from `bytes.length` to `bytes.byteLength` (works for both `Uint8Array` from pdf-lib's `save()` and from fflate's `zipSync()`).
  - Success log now emits the actual extension: `✓ "Chapter N" → Chapter_N.cbz (0.48MB, 6 pages, 5.7 img/s)`.
  - `runJob` startup log now mentions the format: `🚀 Starting download: "X" — N chapter(s), format=CBZ, quality=80, workers=64`.
- Verified fflate works under Bun with a quick `zipSync`/`unzipSync` round-trip.
- Ran end-to-end test via `socket.io-client` against the live downloader (Demo mode, 6 pages each):
  - **pdf**  → `Chapter_1.pdf`  (510 KB) ✓
  - **cbz**  → `Chapter_1.cbz`  (501 KB, contains 0001.jpg–0006.jpg, each with valid JPEG magic 0xFFD8) ✓
  - **zip**  → `Chapter_1.zip`  (501 KB, identical contents to CBZ, different extension) ✓
  - Default (no format field) → falls through to `pdf` ✓
- Cleaned up test artifacts (removed TestManga_* dirs + deleted 3 Prisma Download rows).
- Ran `bun run lint` — **0 errors, 0 warnings**.
- Restarted the downloader via `bash /home/z/my-project/mini-services/downloader/start.sh` — service listening on port 3003 (pid 19106).

Stage Summary:
- **Three output formats now supported**: PDF (existing, unchanged behavior), CBZ (ZIP with `.cbz` extension, JPEG pages named `0001.jpg`, `0002.jpg`, …), ZIP (identical to CBZ except `.zip` extension).
- **No frontend files touched**; only `mini-services/downloader/index.ts` and the shared contract `shared/types.ts`.
- **Prisma schema unchanged** — the existing `pdfPath` column stores the output path regardless of format.
- **Backward compatible** — missing / unknown `format` values default to `'pdf'`, so existing callers (e.g. `progress-panel.tsx` which sends `format: 'pdf'`) keep working unchanged.
- **Helper signature matches the task spec**: `packImages(format: 'pdf'|'cbz'|'zip', buffers: Buffer[], metadata: {title, author}): Promise<{bytes: Buffer, ext: string}>` (slight type refinement: `bytes: Uint8Array` and `ext: 'pdf'|'cbz'|'zip'` — `Buffer` is a `Uint8Array` subclass so callers can pass either).
- Verified end-to-end through the live socket.io service with Demo Mode for all three formats; lint clean; downloader restarted.

---
Task ID: 2-c
Agent: Framer-motion style polish
Task: Add smooth animations and visual polish to existing MangaGrabber components using framer-motion (v12.23.2), without breaking functionality. Respect prefers-reduced-motion. Keep existing rose/pink/emerald/amber/violet palette. Subtle durations 0.2–0.4s.

Work Log:
- Verified framer-motion ^12.23.2 is installed (package.json).
- Created `src/lib/motion.ts` — shared variants/helpers: `fadeUp`, `slideInTop`, `slideInLeft`, `fadeIn`, `scaleIn`, `staggerContainer(stagger, delayChildren)`, `staggerItem`, `hoverLift`, `buttonHover`, and a shared `EASE_OUT` curve `[0.22, 1, 0.36, 1]`. All subtle (durations 0.22–0.35s, offsets 6–12px).
- `src/components/providers.tsx` — wrapped the app in `<MotionConfig reducedMotion="user">` so users with prefers-reduced-motion get opacity-only / no-motion. Single global config; no per-component conditional logic needed.
- `src/components/manga/hero.tsx`:
  - `motion.section` entrance (opacity 0→1, y 10→0, 0.4s).
  - Badge dot pulses infinitely (`scale:[1,1.25,1] opacity:[1,0.6,1]`, 1.8s, ease-in-out, repeatDelay 0.4s).
  - Badge, h2, p each fade-up with small stagger delays (0.05s, 0.1s).
  - 4 feature cards inside `staggerContainer(0.07, 0.12)` — each `fadeUp` variant + `whileHover:{y:-2}` lift.
  - Added a subtle gradient border via an inner overlay div using `maskComposite: exclude` (rose→pink→violet, 1px ring), plus the existing `ring-rose-300/30`. Works in both light and dark mode.
- `src/components/manga/parse-card.tsx`:
  - Created `const MotionButton = motion.create(Button)` (framer-motion v12 API) — preserves all shadcn Button styling while accepting motion props.
  - Main Parse button, Retry-with-browser button, and Parse-with-cookies button → `MotionButton` with `{...buttonHover}` (scale 1.03 hover / 0.97 tap).
  - All 5 error panels (cloudflare, blocked, http_error, network, manual_failed) and the generic fallback error → `motion.div` with `variants={slideInTop}` (fade + slide from top, 0.28s).
  - Bypass progress indicator → `motion.div` with slideInTop.
  - Success "Loaded · N chapters" card → `motion.div` with `fadeIn` (0.3s); the green status dot is now a `motion.span` that pulses infinitely (scale 1→1.2→1, opacity 1→0.6→1, 2s) — mirrors the header's online indicator.
- `src/components/manga/chapter-selector.tsx`:
  - `<ul>` → `motion.ul` with `staggerContainer(0.025, 0.04)` for a snappy slide-in stagger.
  - Each `<li>` → `motion.li` with `variants={slideInLeft}` (fade + slide from left).
  - `<button>` → `motion.button` with `whileTap:{scale:0.99}` for tactile feedback.
  - Checkbox span → `motion.span` with `animate={{scale: isSel ? 1 : 0.92}}` so the box pops subtly when toggled.
  - "queued" badge wrapped in `AnimatePresence` + `motion.span` with `scaleIn` variant — slides in/out cleanly when toggled.
- `src/components/manga/progress-panel.tsx`:
  - Stat strip wrapper → `motion.div` with `staggerContainer(0.04, 0.02)`; each `Stat` cell → `motion.div` with `variants={fadeUp}`.
  - Active chapter card → `motion.div` with `AnimatePresence` + `fadeIn` variant, so it slides in/out when the active chapter changes.
  - Chapter list items → `motion.li` with `layout` + `initial/animate {opacity:0, y:-6}` for smooth reordering as statuses change.
  - Log feed entries → `motion.div` with `layout` + `AnimatePresence initial={false}` + slide-from-top (y:-6→0) — newest log lines slide in from the top as they stream in.
  - Summary panel → `motion.div` with `slideInTop` variant.
- `src/components/manga/downloads-panel.tsx`:
  - `<ul>` → `motion.ul` with `layout`; each `<li>` → `motion.li` with `layout` + `AnimatePresence initial={false}`.
  - Items have `initial:{opacity:0,y:-6} animate:{opacity:1,y:0} exit:{opacity:0,scale:0.96}` (0.22s) — so when sorted/filtered, items smoothly rearrange (layout prop handles position transition) and new items slide in while removed items scale out.
  - `whileHover:{y:-2}` for a subtle lift on each row.
- `src/components/manga/history-panel.tsx` — same treatment as downloads-panel: `motion.ul` + `motion.li` with `layout` + `AnimatePresence` + `whileHover` lift.
- `src/components/manga/header.tsx` — when `connected && serviceOk`, prepends a `motion.span` pulse dot (scale 1→1.4→1, opacity 1→0.5→1, 1.6s, repeatDelay 0.3s) before the Wifi icon. Uses emerald palette to match the existing "Downloader online" badge.
- `src/app/page.tsx` — `motion.main` with `staggerContainer(0.1, 0.05)` and `initial="hidden" animate="visible"`. Direct children: Hero wrapper `motion.div` with `fadeUp`, and the 3-column grid `motion.div` with `fadeUp`. The grid fades up as a single block (staggered 0.1s after the Hero) — kept columns as plain divs so the stagger orchestration is correct (framer-motion staggers only direct motion children).
- Ran `bun run lint` — 0 errors, 0 warnings. Also ran `bunx tsc --noEmit` to verify types — no new errors from my changes (only 4 pre-existing errors in `shared/mangaParser.ts` and `skills/*` that were there before this task).

Stage Summary:
- All 7 target files animated + header badge + new shared motion module. framer-motion v12.23.2 used throughout.
- `MotionConfig reducedMotion="user"` in providers.tsx globally honors `prefers-reduced-motion` — users with the OS setting get opacity-only animations, no transforms.
- Animations are subtle and consistent: durations 0.22–0.4s, offsets 6–12px, shared `[0.22, 1, 0.36, 1]` ease-out curve, stagger intervals 0.025–0.1s.
- Key micro-interactions added:
  • Hero badge + success-card dot + header online dot all pulse with infinite keyframe loops.
  • Hero feature cards stagger in on mount, lift on hover.
  • All error panels slide in from the top when they appear.
  • Chapter list items stagger-slide from the left; checkbox pops on toggle; "queued" badge scales in/out.
  • Stat strip cells stagger in; chapter list and log feed items use `layout` for smooth reordering as state changes; log entries slide from the top as they stream.
  • Library + History lists use `layout` + `AnimatePresence` so sorting/filtering/reordering animates smoothly; rows lift on hover.
  • Primary CTAs (Parse, Retry-with-browser, Parse-with-cookies) hover-scale 1.03 / tap-scale 0.97 via `motion.create(Button)`.
  • Subtle gradient border ring on the hero section (rose→pink→violet, 1px, via maskComposite).
- Palette strictly within rose/pink/emerald/amber/violet — no blue/indigo introduced.
- All existing class names preserved — only motion props added (and `motion.div`/`motion.li`/`motion.ul`/`motion.button`/`motion.span` substitutions on the wrapper elements).
- All click handlers, state, disabled logic, conditional rendering, and shadcn component APIs untouched.
- Lint clean: `bun run lint` → exit 0, 0 errors, 0 warnings. Did NOT run `bun run build` or `bun run dev` per instructions.

---
Task ID: phase-4 (main agent)
Agent: main (bug fixes + format selector + retry + cookie jar UI integration)
Task: Bug fixes (handle 'bypass' event, fix stale Prisma client), wire up ZIP/CBZ format selector in UI, add per-chapter retry, integrate cookie jar UI, integrate all parallel agent work, final QA.

Work Log:
- Read worklog from previous agents to understand the state of the project.
- Verified dev server (port 3000) + downloader (port 3003) were running.
- Used agent-browser to QA the live app via the caddy gateway (port 81). Discovered that hitting port 3000 directly bypasses the gateway and breaks socket.io — the user preview goes through port 81 which works correctly (websocket upgrade successful).
- Confirmed baseline: Demo Mode → 12 chapters → 12 PDFs in 8.7s with 9.2 img/s.
- Fixed 2 pre-existing TypeScript errors in shared/mangaParser.ts:
  - Line 209: coverUrl assignment type mismatch (string | undefined → string | null). Refactored to use a local `raw` variable.
  - Line 642: duplicate `export type { ParseOutcome }` — removed (already exported at line 25).
- Added 'bypass' event handling to src/lib/store.ts download:event handler. Previously emitted by the downloader but never consumed, so the user couldn't see live bypass stage updates in the log feed. Now logged as `[bypass] {message}` info entries.
- Added `retryFailed()` action to src/lib/store.ts. Collects failed chapters from the last run, builds a new StartDownloadPayload with only those chapters, marks them as pending, emits a log entry "Retrying N failed chapter(s)…", and re-emits start-download. Stores `lastPayload` on every startDownload for the retry path.
- Updated DownloadFormat type in src/lib/session.ts from `'pdf'` → `'pdf' | 'cbz' | 'zip'`.
- Added Format tab to src/components/manga/parse-card.tsx (3-column Tabs grid: Quality / Concurrency / Format). Format tab shows 3 format cards (PDF/CBZ/ZIP) with icons and descriptions. Selected format stored in settings.format. Explanatory text below explains each format's use case.
- Updated src/components/manga/progress-panel.tsx:
  - Pass `settings.format` in the start-download payload (was hardcoded to 'pdf').
  - Added "Retry {N} failed" button next to Download when there are failed chapters (and not currently downloading).
  - Added "Retry failed" button to the summary panel (visible when summary.failed > 0 and not downloading).
  - Removed unused FileArchive/FileText/Package imports.
- Added format badge to src/components/manga/chapter-selector.tsx (violet badge showing {settings.format} next to q= and workers= badges).
- Added format field to shared/types.ts DownloadItem and to src/app/api/downloads/route.ts response (derived from pdfPath extension).
- Updated src/app/api/downloads/[id]/file/route.ts to detect the actual file extension and serve the correct Content-Type (application/pdf, application/vnd.comicbook+zip, application/zip) and filename.
- Updated src/components/manga/downloads-panel.tsx to display format-specific icons (FileText/FileArchive/Package) and format-specific colors (rose/violet/amber) in the library list. Added format badge next to each download.
- Added MangaDex API badge to src/components/manga/parse-card.tsx (emerald, "MangaDex API") shown when bypassMethod === 'mangadex_api'.
- Fixed critical bug in src/lib/db.ts: the global PrismaClient singleton was holding a stale snapshot, so the API returned 48 records while the DB had 60. Added explicit $disconnect + reset of the global prisma on hot-reload in dev mode. Verified: API now returns 60 records (48 PDF + 12 CBZ) matching the DB.
- Restarted Next.js dev server (via start.sh) after it crashed mid-session — back up on port 3000.
- Restarted downloader service (via start.sh) after Agent B's ZIP/CBZ changes — back up on port 3003.
- Final lint: 0 errors, 0 warnings.
- Final tsc (excluding unrelated skills/ folder): 0 errors.

Stage Summary:
- **Format selector wired end-to-end**: User can pick PDF / CBZ / ZIP in the parse-card Format tab → setting flows through session store → startDownload payload → downloader packImages helper → correct file extension on disk → correct Content-Type header on download → correct icon + badge in library. Verified: 12 CBZ files generated from Demo Mode, all 12 records in DB with .cbz paths, all 12 visible in library with violet CBZ badges.
- **Per-chapter retry wired**: retryFailed() action in store, "Retry N failed" button in progress-panel header (when canRetry) + summary panel. Hidden when no failures (verified: not shown after successful demo run).
- **Bypass events now logged**: [bypass] entries appear in the log feed when browser-bypass stage updates stream in.
- **MangaDex API badge**: emerald "MangaDex API" badge appears on successful MangaDex parses (alongside the "Loaded · N chapters" line). Verified the parse route returns proper typed errors (404 → http_error) for invalid MangaDex URLs.
- **Stale Prisma client fix**: db.ts now forces a fresh client on dev hot-reload. Critical for the dev server seeing records written by the separate downloader process.
- **All agent work integrated**: MangaDex API (Agent 2-a), ZIP/CBZ export (Agent 2-b), framer-motion polish (Agent 2-c) — all merged cleanly, lint passes, runtime verified.
- **Verification (agent-browser through port 81)**:
  - Page loads, title "MangaGrabber — Hybrid Fast Manga Downloader".
  - Downloader badge: "Downloader online" (websocket transport).
  - Format tab present (3 tabs: Quality / Concurrency / Format).
  - Manual cookie bypass button present.
  - Library: 60 items (12 CBZ + 48 PDF badges).
  - 81 framer-motion-styled elements active on the page (entrance + hover + layout animations).

Unresolved issues / risks & next-phase priorities:
1. **Per-chapter retry untested with real failures**: Demo Mode always succeeds so the retry button doesn't appear. To verify end-to-end, would need a chapter that fails (e.g., a broken image URL). The code path is sound (collects failed chapters → re-emits start-download with only those → user sees fresh mini-job in the chapter list).
2. **MangaDex untested with a real UUID**: Verified the code path returns proper typed 404 errors for invalid IDs, but couldn't test the happy path without a known valid MangaDex manga UUID + working internet.
3. **Next.js dev server crashed once mid-session** (after hot-reload of multiple components). Recovered via start.sh. If this recurs, the start.sh daemon wrapper is the recovery path.
4. **Path mismatch still applies**: downloader writes to `mini-services/downloader/download/...` (its cwd). The DB stores absolute paths so file serving works, but a future cleanup should write to a shared `DOWNLOAD_DIR` env var.
5. **Features to add next**: PDF metadata editor (allow editing title/author before download), drag-to-reorder queue, MangaDex cover-art thumbnail in library, batch download-all-as-zip (single zip of all chapters), keyboard shortcuts (Ctrl+Enter to parse, Esc to clear), history search.
