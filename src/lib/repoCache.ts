/**
 * In-memory cache for manga extension repositories.
 *
 * Fetches index.min.json from each repo on first access, caches for 1 hour,
 * and provides search/filter helpers. All work happens server-side to keep
 * the client bundle small and avoid CORS issues with raw.githubusercontent.com.
 */

import type {
  RepoInfo,
  RepoExtension,
  RepoSummary,
  RepoCatalogEntry,
} from '@shared/repoSources'

/** The 5 repos the user requested. */
export const REPOS: RepoInfo[] = [
  {
    id: 'keiyoushi',
    name: 'Keiyoushi',
    indexUrl: 'https://raw.githubusercontent.com/keiyoushi/extensions/repo/index.min.json',
    apkBaseUrl: 'https://raw.githubusercontent.com/keiyoushi/extensions/repo/',
  },
  {
    id: 'yuzono',
    name: 'Yuzono',
    indexUrl: 'https://raw.githubusercontent.com/yuzono/manga-repo/repo/index.min.json',
    apkBaseUrl: 'https://raw.githubusercontent.com/yuzono/manga-repo/repo/',
  },
  {
    id: 'mojuru',
    name: 'Cursed (NSFW)',
    indexUrl: 'https://raw.githubusercontent.com/mojuru/cursed-manga-repo/repo/index.min.json',
    apkBaseUrl: 'https://raw.githubusercontent.com/mojuru/cursed-manga-repo/repo/',
  },
  {
    id: 'kareadita',
    name: 'Kareadita',
    indexUrl: 'https://raw.githubusercontent.com/Kareadita/tach-extension/repo/index.min.json',
    apkBaseUrl: 'https://raw.githubusercontent.com/Kareadita/tach-extension/repo/',
  },
  {
    id: 'suwayomi',
    name: 'Suwayomi',
    indexUrl: 'https://raw.githubusercontent.com/Suwayomi/tachiyomi-extension/repo/index.min.json',
    apkBaseUrl: 'https://raw.githubusercontent.com/Suwayomi/tachiyomi-extension/repo/',
  },
]

const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour
const FETCH_TIMEOUT_MS = 12_000

interface CacheEntry {
  extensions: RepoExtension[]
  fetchedAt: number
  error?: string
}

const cache = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<RepoExtension[]>>()

/** Fetch a single repo's index with timeout + caching. */
async function fetchRepo(repo: RepoInfo): Promise<RepoExtension[]> {
  const cached = cache.get(repo.id)
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS && !cached.error) {
    return cached.extensions
  }

  // Dedupe concurrent requests for the same repo
  const existing = inflight.get(repo.id)
  if (existing) return existing

  const promise = (async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    try {
      const res = await fetch(repo.indexUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        // Revalidate at the CDN level every hour
        next: { revalidate: 3600 },
      })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      const data = (await res.json()) as RepoExtension[]
      if (!Array.isArray(data)) {
        throw new Error('Invalid index format (expected array)')
      }
      cache.set(repo.id, { extensions: data, fetchedAt: Date.now() })
      return data
    } catch (err: any) {
      // Cache the error briefly so we don't hammer the repo on every request
      cache.set(repo.id, {
        extensions: cache.get(repo.id)?.extensions ?? [],
        fetchedAt: Date.now(),
        error: err?.message || 'Fetch failed',
      })
      throw err
    } finally {
      clearTimeout(timer)
      inflight.delete(repo.id)
    }
  })()

  inflight.set(repo.id, promise)
  return promise
}

/** Get a summary of all repos (counts, languages, fetch status). */
export async function getRepoSummaries(): Promise<RepoSummary[]> {
  const results = await Promise.allSettled(REPOS.map(async (repo) => {
    try {
      const extensions = await fetchRepo(repo)
      const languages = new Set<string>()
      let sourceCount = 0
      for (const ext of extensions) {
        for (const src of ext.sources ?? []) {
          sourceCount++
          if (src.lang) languages.add(src.lang)
        }
      }
      return {
        id: repo.id,
        name: repo.name,
        extensionCount: extensions.length,
        sourceCount,
        languages: Array.from(languages).sort(),
        fetchedAt: cache.get(repo.id)?.fetchedAt ?? null,
      } satisfies RepoSummary
    } catch (err: any) {
      return {
        id: repo.id,
        name: repo.name,
        extensionCount: 0,
        sourceCount: 0,
        languages: [],
        fetchedAt: cache.get(repo.id)?.fetchedAt ?? null,
        error: err?.message || 'Fetch failed',
      } satisfies RepoSummary
    }
  }))
  return results.map((r) => (r.status === 'fulfilled' ? r.value : {
    id: 'unknown',
    name: 'Unknown',
    extensionCount: 0,
    sourceCount: 0,
    languages: [],
    fetchedAt: null,
    error: 'Unknown error',
  }))
}

export interface SearchParams {
  query?: string
  lang?: string
  repoIds?: string[]
  includeNsfw?: boolean
  limit?: number
}

/** Search/filter extensions across repos. Returns a flat catalog. */
export async function searchExtensions(params: SearchParams): Promise<RepoCatalogEntry[]> {
  const { query, lang, repoIds, includeNsfw = false, limit = 200 } = params
  const targetRepos = repoIds?.length
    ? REPOS.filter((r) => repoIds.includes(r.id))
    : REPOS

  const q = query?.trim().toLowerCase()

  const results: RepoCatalogEntry[] = []
  const settled = await Promise.allSettled(
    targetRepos.map(async (repo) => {
      try {
        const extensions = await fetchRepo(repo)
        for (const ext of extensions) {
          // NSFW filter
          if (!includeNsfw && ext.nsfw === 1) continue

          // Language filter: match if any source has the lang OR the extension's primary lang matches
          if (lang && lang !== 'all') {
            const matches =
              ext.lang === lang ||
              ext.sources?.some((s) => s.lang === lang)
            if (!matches) continue
          }

          // Query filter: match extension name or any source name
          if (q) {
            const haystacks = [
              ext.name.toLowerCase(),
              ext.pkg.toLowerCase(),
              ...ext.sources.map((s) => s.name.toLowerCase()),
              ...ext.sources.map((s) => s.baseUrl?.toLowerCase() ?? ''),
            ]
            if (!haystacks.some((h) => h.includes(q))) continue
          }

          results.push({ repoId: repo.id, repoName: repo.name, ext })
        }
      } catch {
        // Skip failed repos
      }
    }),
  )
  void settled

  // Sort: name asc, then sources count desc
  results.sort((a, b) => {
    if (a.ext.name !== b.ext.name) return a.ext.name.localeCompare(b.ext.name)
    return (b.ext.sources?.length ?? 0) - (a.ext.sources?.length ?? 0)
  })

  return results.slice(0, limit)
}

/** Force-refresh all repos (clears cache). */
export function refreshRepos(): void {
  cache.clear()
}

/** Get the list of repo definitions for the client. */
export function getRepoList(): RepoInfo[] {
  return REPOS
}
