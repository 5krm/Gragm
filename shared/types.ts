// Shared contract between the Next.js frontend, API routes and the downloader
// mini-service (socket.io on port 3003).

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

export interface Cookie {
  name: string
  value: string
  domain?: string
  path?: string
  expires?: number
  httpOnly?: boolean
  secure?: boolean
  sameSite?: 'Strict' | 'Lax' | 'None'
}

/** Session data captured by the browser when bypassing Cloudflare.
 *  Reused by the fast-HTTP downloader so it doesn't hit the challenge again. */
export interface BypassSession {
  cookies: Cookie[]
  userAgent: string
  capturedAt: string
}

export interface MangaHistoryItem {
  id: string
  title: string
  url: string
  coverUrl: string | null
  site: string | null
  chapterCount: number
  lastAccessed: string
}

export interface DownloadItem {
  id: string
  mangaTitle: string
  mangaUrl: string
  coverUrl: string | null
  chapterTitle: string
  chapterNumber: number
  fileSizeBytes: string
  imageCount: number
  quality: number
  durationMs: number
  status: string
  createdAt: string
  /** Output format derived from the file extension (pdf | cbz | zip). */
  format?: 'pdf' | 'cbz' | 'zip'
}

// ---- MangaDex search results ----

export interface MangaSearchResult {
  id: string
  title: string
  description: string
  coverUrl: string | null
  tags: string[]
  status: string
  lastChapter: string
  year: number | null
  url: string
}

// ---- Unified search results (across all sites for a language) ----

export interface UnifiedSearchHit {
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

export interface UnifiedSearchResponse {
  query: string
  lang: string
  sitesChecked: number
  sitesOk: number
  mangadexIncluded: boolean
  count: number
  results: UnifiedSearchHit[]
}

// ---- WebSocket (socket.io) protocol on port 3003 ----

export interface PdfMetadata {
  title?: string
  author?: string
  subject?: string
  creator?: string
}

export interface StartDownloadPayload {
  mangaUrl: string
  mangaTitle: string
  /** Optional cover-art URL (e.g. MangaDex thumbnail) shown in the library. */
  coverUrl?: string | null
  chapters: { url: string; title: string; number: number }[]
  quality: number // 1-100 (JPEG/PNG re-encode quality)
  workers: number // concurrency
  format: 'pdf' | 'cbz' | 'zip'
  /** Optional browser-bypass session (cookies + UA) reused by fast HTTP. */
  session?: BypassSession
  /** Optional PDF metadata (title, author, subject). */
  pdfMetadata?: PdfMetadata
  /** If true, pack all chapters into a single ZIP archive. */
  batchZip?: boolean
}

export type DownloadEvent =
  | { type: 'queue'; total: number }
  | { type: 'chapter-start'; index: number; total: number; chapterTitle: string; chapterNumber: number; imageCount: number }
  | { type: 'image-progress'; index: number; total: number; downloaded: number; failed: number; chapterTitle: string }
  | { type: 'chapter-complete'; index: number; total: number; chapterTitle: string; chapterNumber: number; imageCount: number; fileSizeBytes: number; durationMs: number; pdfPath: string; downloadId: string }
  | { type: 'chapter-failed'; index: number; total: number; chapterTitle: string; error: string }
  | { type: 'log'; level: 'info' | 'warn' | 'error' | 'success'; message: string }
  | { type: 'bypass'; stage: string; message: string; attempt?: number }
  | { type: 'complete'; total: number; success: number; failed: number; durationMs: number; totalImages: number; avgSpeed: number }
