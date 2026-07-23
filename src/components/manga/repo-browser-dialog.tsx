'use client'

/**
 * Manga Sources browser dialog.
 *
 * Lets the user browse the 5 Tachiyomi/Mihon-style extension repos, filter by
 * language / repo / NSFW, search by name/baseUrl, and pick a source. Picking a
 * source calls `onSelectSource(baseUrl, sourceName)` so the parent can fill the
 * URL input.
 *
 * Design intent: clean, practical, minimal — solid colors, simple borders, no
 * gradients, no sparkles, no animated illustrations. Feels like a settings
 * panel, not a landing page.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Search,
  X,
  Inbox,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  ShieldAlert,
  Flame,
  Globe,
  Check,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { languageName, languageFlag } from '@shared/repoSources'
import type { RepoCatalogEntry, RepoSummary } from '@shared/repoSources'

interface Props {
  open: boolean
  onClose: () => void
  onSelectSource: (baseUrl: string, sourceName: string) => void
}

/** Top ~12 languages offered as quick filter chips. */
const TOP_LANGS = [
  'en', 'ja', 'ko', 'zh', 'es', 'pt-BR', 'fr', 'de', 'it', 'ru', 'id', 'ar', 'tr', 'vi', 'th',
]

/** Repo display config: name, accent color (tailwind classes). */
const REPO_META: Record<string, { label: string; short: string; accent: string; dot: string }> = {
  keiyoushi:  { label: 'Keiyoushi',          short: 'Kei',  accent: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300',         dot: 'bg-sky-500' },
  yuzono:     { label: 'Yuzono',             short: 'Yuz',  accent: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300', dot: 'bg-violet-500' },
  mojuru:     { label: 'Cursed (NSFW)',      short: 'Cur',  accent: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300',         dot: 'bg-rose-500' },
  kareadita:  { label: 'Kareadita',          short: 'Kar',  accent: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300', dot: 'bg-emerald-500' },
  suwayomi:   { label: 'Suwayomi',           short: 'Suw',  accent: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300',     dot: 'bg-amber-500' },
}

const REPO_ORDER = ['keiyoushi', 'yuzono', 'mojuru', 'kareadita', 'suwayomi']

/** Strip the common "Tachiyomi: " / "TachiyomiSY: " prefixes for cleaner display. */
function cleanExtName(name: string): string {
  return name.replace(/^(Tachiyomi(SY|AZ)?:\s*)/i, '').trim() || name
}

/** Truncate a URL to its origin + first path segment, for display. */
function truncateUrl(url: string, max = 48): string {
  if (!url) return ''
  if (url.length <= max) return url
  return url.slice(0, max - 1) + '…'
}

interface SearchResponse {
  count: number
  results: RepoCatalogEntry[]
}
interface ReposResponse {
  repos: { id: string; name: string; indexUrl: string; apkBaseUrl: string }[]
  summaries: RepoSummary[]
}

export function RepoBrowserDialog({ open, onClose, onSelectSource }: Props) {
  // ── Filter state ──────────────────────────────────────────────────────
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [lang, setLang] = useState<string>('all')
  const [enabledRepos, setEnabledRepos] = useState<Set<string>>(new Set(REPO_ORDER))
  const [showNsfw, setShowNsfw] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const qc = useQueryClient()
  const searchInputRef = useRef<HTMLInputElement>(null)

  // ── Debounce the search input 300ms ───────────────────────────────────
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query.trim()), 300)
    return () => clearTimeout(id)
  }, [query])

  // ── Body scroll lock + escape handling ────────────────────────────────
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    // Focus the search input shortly after opening
    const t = setTimeout(() => searchInputRef.current?.focus(), 60)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      clearTimeout(t)
    }
  }, [open, onClose])

  // Reset expand state when filters change (so we don't keep stale expansion)
  useEffect(() => { setExpandedId(null) }, [debouncedQuery, lang, enabledRepos, showNsfw])

  // ── Build the search API URL ──────────────────────────────────────────
  const searchUrl = useMemo(() => {
    const sp = new URLSearchParams()
    if (debouncedQuery) sp.set('q', debouncedQuery)
    if (lang && lang !== 'all') sp.set('lang', lang)
    if (enabledRepos.size > 0 && enabledRepos.size < REPO_ORDER.length) {
      sp.set('repos', Array.from(enabledRepos).join(','))
    }
    if (showNsfw) sp.set('nsfw', '1')
    sp.set('limit', '200')
    return `/api/repos/search?${sp.toString()}`
  }, [debouncedQuery, lang, enabledRepos, showNsfw])

  // ── React Query: search ───────────────────────────────────────────────
  const { data, isLoading, isFetching, isError } = useQuery<SearchResponse>({
    queryKey: ['repo-search', searchUrl],
    queryFn: async () => {
      const res = await fetch(searchUrl)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json() as Promise<SearchResponse>
    },
    enabled: open,
    placeholderData: (prev) => prev, // keepPreviousData
    staleTime: 30_000,
  })

  // ── React Query: repo summaries (for the footer stat line) ────────────
  const { data: reposData } = useQuery<ReposResponse>({
    queryKey: ['repos'],
    queryFn: async () => {
      const res = await fetch('/api/repos')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json() as Promise<ReposResponse>
    },
    enabled: open,
    staleTime: 5 * 60_000,
  })

  const results = data?.results ?? []
  const totalCount = data?.count ?? 0

  // ── Refresh handler ───────────────────────────────────────────────────
  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await fetch('/api/repos/refresh', { method: 'POST' })
      await qc.invalidateQueries({ queryKey: ['repo-search'] })
      await qc.invalidateQueries({ queryKey: ['repos'] })
    } catch {
      // swallow — not critical
    } finally {
      setTimeout(() => setRefreshing(false), 400)
    }
  }

  // ── Source selection ──────────────────────────────────────────────────
  const handleSelect = (baseUrl: string, sourceName: string) => {
    onSelectSource(baseUrl, sourceName)
    onClose()
  }

  const toggleRepo = (id: string) => {
    setEnabledRepos((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        // Don't allow disabling the last one
        if (next.size === 1) return prev
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  if (!open) return null

  const totalSources = reposData?.summaries.reduce((s, r) => s + r.sourceCount, 0) ?? 0

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="repo-browser-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
      >
        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-3 border-b border-border bg-background px-5 py-4">
          <div className="min-w-0">
            <h2 id="repo-browser-title" className="text-base font-bold text-foreground">
              Manga Sources
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Browse 5 extension repos — pick a source to parse
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ── Filter bar (sticky) ─────────────────────────────────────── */}
        <div className="sticky top-0 z-10 space-y-3 border-b border-border bg-card px-5 py-3">
          {/* Search + refresh */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, source, or URL…"
                className="h-9 pl-9 pr-3 text-sm"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={refreshing}
              className="h-9 shrink-0 gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>

          {/* Language chips — horizontal scroll */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <LangChip
              active={lang === 'all'}
              onClick={() => setLang('all')}
              flag="🌐"
              label="All"
            />
            {TOP_LANGS.map((code) => (
              <LangChip
                key={code}
                active={lang === code}
                onClick={() => setLang(code)}
                flag={languageFlag(code)}
                label={languageName(code)}
              />
            ))}
          </div>

          {/* Repo filter + NSFW toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-muted-foreground">Repos:</span>
            {REPO_ORDER.map((id) => {
              const meta = REPO_META[id]
              const active = enabledRepos.has(id)
              const isCursed = id === 'mojuru'
              return (
                <button
                  key={id}
                  onClick={() => toggleRepo(id)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? meta.accent
                      : 'border-border bg-background text-muted-foreground hover:bg-muted'
                  }`}
                  aria-pressed={active}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                  {meta.label.replace(' (NSFW)', '')}
                  {isCursed && (
                    <span className="rounded bg-rose-100 px-1 text-[9px] font-bold uppercase text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                      NSFW
                    </span>
                  )}
                </button>
              )
            })}

            <div className="ml-auto flex items-center gap-2">
              <label htmlFor="nsfw-toggle" className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <Switch
                  id="nsfw-toggle"
                  checked={showNsfw}
                  onCheckedChange={setShowNsfw}
                />
                Show NSFW
              </label>
            </div>
          </div>

          {showNsfw && (
            <div className="flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span>NSFW sources are now visible. Some may require Cloudflare bypass cookies.</span>
            </div>
          )}

          {/* Results count */}
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span>
              {isLoading || isFetching
                ? 'Searching…'
                : `${totalCount} extension${totalCount === 1 ? '' : 's'} found`}
            </span>
            {totalSources > 0 && (
              <span className="hidden sm:inline">
                {reposData?.summaries.length ?? 0} repos · {totalSources.toLocaleString()} total sources
              </span>
            )}
          </div>
        </div>

        {/* ── Results list ────────────────────────────────────────────── */}
        <ScrollArea className="flex-1 min-h-0">
          <div className="p-3">
            {isLoading && results.length === 0 ? (
              <ResultsSkeleton />
            ) : isError ? (
              <EmptyState message="Failed to load sources. Try refreshing." />
            ) : results.length === 0 ? (
              <EmptyState message="No sources found. Try a different language or search term." />
            ) : (
              <div className="space-y-1.5">
                {results.map((entry) => (
                  <ResultCard
                    key={`${entry.repoId}:${entry.ext.pkg}`}
                    entry={entry}
                    expanded={expandedId === `${entry.repoId}:${entry.ext.pkg}`}
                    onToggle={() =>
                      setExpandedId((prev) =>
                        prev === `${entry.repoId}:${entry.ext.pkg}`
                          ? null
                          : `${entry.repoId}:${entry.ext.pkg}`,
                      )
                    }
                    onSelect={handleSelect}
                    showNsfw={showNsfw}
                  />
                ))}
              </div>
            )}
          </div>
        </ScrollArea>

        {/* ── Footer ──────────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background px-5 py-3">
          <p className="max-w-xl text-[11px] leading-relaxed text-muted-foreground">
            These are Tachiyomi/Mihon extension catalogs. Clicking a source fills the URL input
            with its <span className="font-mono">baseUrl</span> so you can parse a specific series page.
          </p>
          <Button variant="outline" size="sm" onClick={onClose} className="h-8 shrink-0">
            Close
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────

function LangChip({
  active,
  onClick,
  flag,
  label,
}: {
  active: boolean
  onClick: () => void
  flag: string
  label: string
}) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
        active
          ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
          : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
      }`}
      aria-pressed={active}
    >
      <span className="text-xs leading-none">{flag}</span>
      {label}
    </button>
  )
}

function ResultCard({
  entry,
  expanded,
  onToggle,
  onSelect,
  showNsfw,
}: {
  entry: RepoCatalogEntry
  expanded: boolean
  onToggle: () => void
  onSelect: (baseUrl: string, sourceName: string) => void
  showNsfw: boolean
}) {
  const { ext, repoId, repoName } = entry
  const meta = REPO_META[repoId] ?? { label: repoName, accent: 'border-border bg-muted text-foreground', dot: 'bg-muted-foreground' }
  const sources = ext.sources ?? []
  const sourceCount = sources.length

  // Top 3 source languages for the language badges
  const topLangs = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of sources) {
      if (!s.lang) continue
      counts.set(s.lang, (counts.get(s.lang) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([code]) => code)
  }, [sources])

  const hasCloudflare = sources.some((s) => s.hasCloudflare === 1)
  const displayName = cleanExtName(ext.name)
  const cardId = `${repoId}:${ext.pkg}`

  return (
    <div
      className={`overflow-hidden rounded-lg border bg-card transition-colors ${
        expanded ? 'border-rose-200 dark:border-rose-900' : 'border-border'
      }`}
    >
      {/* Card header — clickable */}
      <button
        onClick={onToggle}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-muted/50 transition-colors"
        aria-expanded={expanded}
      >
        <ChevronRight
          className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${
            expanded ? 'rotate-90' : ''
          }`}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-foreground">{displayName}</span>
            {showNsfw && ext.nsfw === 1 && (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-rose-100 px-1 py-0.5 text-[9px] font-bold uppercase text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                <Flame className="h-2.5 w-2.5" />
                NSFW
              </span>
            )}
            {hasCloudflare && (
              <span
                className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold uppercase text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                title="Some sources sit behind Cloudflare"
              >
                <ShieldAlert className="h-2.5 w-2.5" />
                CF
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${meta.accent}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
              {meta.label.replace(' (NSFW)', '')}
            </span>
            {topLangs.map((code) => (
              <span
                key={code}
                className="inline-flex items-center gap-0.5 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground"
              >
                <span className="text-[10px] leading-none">{languageFlag(code)}</span>
                {languageName(code)}
              </span>
            ))}
            <span className="text-[10px] text-muted-foreground">
              · {sourceCount} source{sourceCount === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      </button>

      {/* Expanded source list */}
      {expanded && (
        <div className="border-t border-border bg-muted/30">
          {sourceCount === 0 ? (
            <div className="px-3 py-3 text-xs text-muted-foreground">No sources listed.</div>
          ) : (
            <div className="max-h-72 overflow-y-auto custom-scrollbar">
              {sources.map((src, idx) => (
                <div
                  key={`${src.id}-${idx}`}
                  className="flex items-center gap-2 border-b border-border/40 px-3 py-2 last:border-b-0 hover:bg-background/60 transition-colors"
                >
                  <span className="text-sm leading-none">{languageFlag(src.lang)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-medium text-foreground">{src.name}</span>
                      <span className="shrink-0 rounded bg-muted px-1 py-0.5 font-mono text-[9px] uppercase text-muted-foreground">
                        {src.lang}
                      </span>
                      {src.hasCloudflare === 1 && (
                        <ShieldAlert className="h-3 w-3 shrink-0 text-amber-500" />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                      <Globe className="h-2.5 w-2.5 shrink-0" />
                      <code className="truncate font-mono">{truncateUrl(src.baseUrl, 56)}</code>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 gap-1 text-[11px]"
                    onClick={() => onSelect(src.baseUrl, src.name)}
                  >
                    <Check className="h-3 w-3" />
                    Use
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <div className="grid h-10 w-10 place-items-center rounded-lg border border-border bg-muted text-muted-foreground">
        <Inbox className="h-5 w-5" />
      </div>
      <p className="max-w-xs text-xs text-muted-foreground">{message}</p>
    </div>
  )
}

function ResultsSkeleton() {
  return (
    <div className="space-y-1.5">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="rounded-lg border border-border bg-card p-3">
          <div className="flex items-center gap-2">
            <div className="h-3.5 w-3.5 rounded bg-muted" />
            <div className="h-3.5 w-40 rounded bg-muted" />
          </div>
          <div className="mt-2 flex gap-1.5">
            <div className="h-4 w-16 rounded bg-muted" />
            <div className="h-4 w-12 rounded bg-muted" />
            <div className="h-4 w-14 rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}
