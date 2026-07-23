'use client'

/**
 * Manga Sources browser dialog — language-first flow.
 *
 * 3-step wizard:
 *   1. Pick a language (Arabic recommended/highlighted by default)
 *   2. Pick a working manga site for that language (with live health status)
 *   3. Search the site for a manga title → pick a result
 *
 * Picking a manga calls `onSelectSource(mangaSeriesUrl, mangaTitle)` so the
 * parent fills its URL input with the exact series page URL — ready to parse.
 *
 * Design: clean, practical, minimal — solid colors, simple borders, no
 * gradients, no sparkles, no animations beyond transition-colors.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Search,
  X,
  Inbox,
  ChevronRight,
  ChevronLeft,
  Globe,
  Loader2,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  WifiOff,
  BookOpen,
  ArrowRight,
} from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { languageName, languageFlag } from '@shared/repoSources'
import type { RepoSummary } from '@shared/repoSources'

interface Props {
  open: boolean
  onClose: () => void
  onSelectSource: (url: string, name: string) => void
}

/* ─── Types ─── */
interface SiteEntry {
  name: string
  baseUrl: string
  lang: string
  repo: string
  nsfw: boolean
  hasCloudflare: boolean
  health?: 'ok' | 'cloudflare' | 'dead' | 'unknown'
}

interface MangaHit {
  title: string
  url: string
}

/* ─── Curated language list — Arabic first (user-requested default) ─── */
const FEATURED_LANGS = ['ar']
const TOP_LANGS = [
  'en', 'ja', 'ko', 'zh', 'es', 'pt-BR', 'fr', 'de', 'it', 'ru',
  'id', 'tr', 'vi', 'th', 'pl', 'nl', 'hu', 'cs', 'sv', 'uk',
  'he', 'fa', 'hi', 'ms', 'tl', 'ceb', 'jv', 'my', 'km', 'lo',
  'bn', 'ta', 'te', 'ml', 'mr', 'ur', 'ca', 'eu', 'gl', 'fi',
]

/* ─── Repo accent colors (small dot per site) ─── */
const REPO_DOT: Record<string, string> = {
  keiyoushi: 'bg-sky-500',
  yuzono: 'bg-violet-500',
  mojuru: 'bg-rose-500',
  kareadita: 'bg-emerald-500',
  suwayomi: 'bg-amber-500',
}

export function RepoBrowserDialog({ open, onClose, onSelectSource }: Props) {
  // The inner component only mounts when `open` becomes true, so its useState
  // initializers (step=1, site=null) run fresh on each open — no effect needed.
  if (!open) return null
  return (
    <DialogInner
      onClose={onClose}
      onSelectSource={onSelectSource}
    />
  )
}

function DialogInner({
  onClose,
  onSelectSource,
}: {
  onClose: () => void
  onSelectSource: (url: string, name: string) => void
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [lang, setLang] = useState<string>('ar')
  const [site, setSite] = useState<SiteEntry | null>(null)

  // Body scroll lock + Escape to close
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (step === 3) setStep(2)
        else if (step === 2) setStep(1)
        else onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [step, onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="repo-dialog-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with breadcrumb */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="min-w-0">
            <h2 id="repo-dialog-title" className="text-sm font-semibold text-foreground">
              Manga Sources
            </h2>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              <button
                onClick={() => setStep(1)}
                className={`transition-colors hover:text-foreground ${step === 1 ? 'font-medium text-foreground' : ''}`}
              >
                Language
              </button>
              <ChevronRight className="h-3 w-3" />
              <button
                onClick={() => step >= 2 && setStep(2)}
                disabled={step < 2}
                className={`transition-colors ${step === 2 ? 'font-medium text-foreground' : ''} ${step < 2 ? 'cursor-default' : 'hover:text-foreground'}`}
              >
                {lang !== 'ar' && step < 2 ? 'Site' : `${languageFlag(lang)} ${languageName(lang)}`}
              </button>
              {step === 3 && (
                <>
                  <ChevronRight className="h-3 w-3" />
                  <span className="truncate font-medium text-foreground">
                    {site?.name}
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step body */}
        <div className="min-h-0 flex-1">
          {step === 1 && (
            <StepLanguage
              current={lang}
              onPick={(l) => {
                setLang(l)
                setSite(null)
                setStep(2)
              }}
            />
          )}
          {step === 2 && (
            <StepSite
              lang={lang}
              onBack={() => setStep(1)}
              onPick={(s) => {
                setSite(s)
                setStep(3)
              }}
            />
          )}
          {step === 3 && site && (
            <StepSearch
              site={site}
              onBack={() => setStep(2)}
              onSelect={(hit) => {
                onSelectSource(hit.url, hit.title)
                onClose()
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   Step 1 — Pick a language
   ═══════════════════════════════════════════════════════════════════ */
function StepLanguage({
  current,
  onPick,
}: {
  current: string
  onPick: (lang: string) => void
}) {
  // Load repo summaries to compute per-language site counts
  const { data: summaries } = useQuery<RepoSummary[]>({
    queryKey: ['repo-summaries'],
    queryFn: async () => {
      const res = await fetch('/api/repos')
      if (!res.ok) return []
      const d = await res.json()
      return d.summaries ?? []
    },
    staleTime: 5 * 60 * 1000,
  })

  // Aggregate site counts per language across all repos
  const langCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of summaries ?? []) {
      for (const l of s.languages ?? []) {
        counts.set(l, (counts.get(l) ?? 0) + 1)
      }
    }
    return counts
  }, [summaries])

  // Build the display list: featured (Arabic) first, then top langs, then rest
  const allLangs = useMemo(() => {
    const set = new Set<string>([...FEATURED_LANGS, ...TOP_LANGS])
    for (const l of langCounts.keys()) if (!set.has(l)) set.add(l)
    return Array.from(set)
  }, [langCounts])

  const featured = FEATURED_LANGS
  const top = TOP_LANGS.filter((l) => langCounts.has(l) || allLangs.includes(l))
  const rest = allLangs.filter((l) => !FEATURED_LANGS.includes(l) && !TOP_LANGS.includes(l))

  const renderChip = (l: string) => {
    const count = langCounts.get(l) ?? 0
    const isCurrent = current === l
    return (
      <button
        key={l}
        onClick={() => onPick(l)}
        className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
          isCurrent
            ? 'border-foreground/30 bg-muted'
            : 'border-border bg-background hover:bg-muted/50'
        }`}
      >
        <span className="text-lg leading-none">{languageFlag(l)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-foreground">
            {languageName(l)}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {count > 0 ? `${count} repos` : l}
          </span>
        </span>
      </button>
    )
  }

  return (
    <ScrollArea className="max-h-[70vh]">
      <div className="p-4">
        {/* Featured: Arabic (user's starting point) */}
        <div className="mb-4">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Recommended
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {featured.map(renderChip)}
          </div>
        </div>

        {/* Top languages */}
        <div className="mb-4">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Popular languages
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {top.map(renderChip)}
          </div>
        </div>

        {/* All others */}
        {rest.length > 0 && (
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              All languages ({rest.length})
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {rest.map(renderChip)}
            </div>
          </div>
        )}

        {!summaries && (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading languages…
          </div>
        )}
      </div>
    </ScrollArea>
  )
}

/* ═══════════════════════════════════════════════════════════════════
   Step 2 — Pick a working site for the language
   ═══════════════════════════════════════════════════════════════════ */
function StepSite({
  lang,
  onBack,
  onPick,
}: {
  lang: string
  onBack: () => void
  onPick: (site: SiteEntry) => void
}) {
  const [filter, setFilter] = useState('')
  const [showAll, setShowAll] = useState(false)

  const { data, isLoading, error } = useQuery<{
    sites: SiteEntry[]
    langName: string
  }>({
    queryKey: ['repo-sites', lang],
    queryFn: async () => {
      const res = await fetch(`/api/repos/sites?lang=${encodeURIComponent(lang)}&health=1`)
      if (!res.ok) throw new Error('Failed to load sites')
      return res.json()
    },
    staleTime: 10 * 60 * 1000,
  })

  const sites = data?.sites ?? []
  const working = sites.filter((s) => s.health === 'ok')
  const cloudflare = sites.filter((s) => s.health === 'cloudflare')
  const dead = sites.filter((s) => s.health === 'dead' || s.health === 'unknown')

  const list = useMemo(() => {
    const pool = showAll ? sites : working
    if (!filter.trim()) return pool
    const q = filter.toLowerCase()
    return pool.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.baseUrl.toLowerCase().includes(q),
    )
  }, [sites, working, showAll, filter])

  return (
    <div className="flex h-full flex-col">
      {/* Top bar: back + filter + count */}
      <div className="flex items-center gap-2 border-b border-border p-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={`Filter ${languageName(lang)} sites…`}
            className="h-8 pl-8 pr-3 text-xs"
          />
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {working.length} working
          {cloudflare.length > 0 && ` · ${cloudflare.length} CF`}
        </span>
      </div>

      {/* List */}
      <ScrollArea className="max-h-[60vh]">
        <div className="p-2">
          {isLoading ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
          ) : error ? (
            <div className="p-6 text-center">
              <div className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-md bg-muted text-muted-foreground">
                <Inbox className="h-5 w-5" />
              </div>
              <p className="text-xs font-medium text-foreground">Failed to load sites</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {(error as Error).message}
              </p>
            </div>
          ) : list.length === 0 ? (
            <div className="p-6 text-center">
              <div className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-md bg-muted text-muted-foreground">
                <Inbox className="h-5 w-5" />
              </div>
              <p className="text-xs font-medium text-foreground">
                {filter ? 'No sites match your filter' : 'No working sites found'}
              </p>
              {!filter && !showAll && sites.length > 0 && (
                <button
                  onClick={() => setShowAll(true)}
                  className="mt-2 text-[11px] text-foreground underline underline-offset-2 hover:text-foreground/80"
                >
                  Show all {sites.length} sites (including blocked)
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-1">
              {list.map((s) => (
                <li key={s.baseUrl}>
                  <button
                    onClick={() => onPick(s)}
                    className="group flex w-full items-center gap-3 rounded-md border border-border bg-background p-2.5 text-left transition-colors hover:bg-muted/50"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-muted">
                      <Globe className="h-4 w-4 text-foreground" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-foreground">
                          {s.name}
                        </span>
                        {s.nsfw && (
                          <Badge variant="outline" className="h-4 px-1 text-[9px] border-amber-300 text-amber-700 dark:border-amber-800 dark:text-amber-400">
                            NSFW
                          </Badge>
                        )}
                      </div>
                      <span className="block truncate text-[10px] text-muted-foreground">
                        {s.baseUrl}
                      </span>
                    </div>
                    <HealthBadge health={s.health} />
                    <span className={`h-2 w-2 shrink-0 rounded-full ${REPO_DOT[s.repo] ?? 'bg-muted-foreground'}`} title={s.repo} />
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* Show-all toggle at bottom */}
          {!isLoading && !showAll && working.length > 0 && working.length < sites.length && list.length > 0 && (
            <div className="mt-2 border-t border-border pt-2 text-center">
              <button
                onClick={() => setShowAll(true)}
                className="text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
              >
                Show all {sites.length} sites (including {cloudflare.length} Cloudflare-blocked)
              </button>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

function HealthBadge({ health }: { health?: string }) {
  if (health === 'ok') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9px] font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400">
        <ShieldCheck className="h-2.5 w-2.5" />
        Live
      </span>
    )
  }
  if (health === 'cloudflare') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9px] font-medium text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400">
        <ShieldAlert className="h-2.5 w-2.5" />
        CF
      </span>
    )
  }
  if (health === 'dead') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[9px] font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400">
        <WifiOff className="h-2.5 w-2.5" />
        Dead
      </span>
    )
  }
  return null
}

/* ═══════════════════════════════════════════════════════════════════
   Step 3 — Search the picked site for a manga title
   ═══════════════════════════════════════════════════════════════════ */
function StepSearch({
  site,
  onBack,
  onSelect,
}: {
  site: SiteEntry
  onBack: () => void
  onSelect: (hit: MangaHit) => void
}) {
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const qc = useQueryClient()

  // Focus the search input on mount
  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 60)
    return () => clearTimeout(t)
  }, [])

  // Debounce the query (300ms)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(t)
  }, [query])

  const { data, isLoading, error } = useQuery<{
    results: MangaHit[]
    method: string
  }>({
    queryKey: ['site-search', site.baseUrl, debounced],
    queryFn: async () => {
      const res = await fetch('/api/repos/search-site', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseUrl: site.baseUrl, query: debounced }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d?.error || `HTTP ${res.status}`)
      }
      return res.json()
    },
    enabled: debounced.length >= 2,
    staleTime: 60 * 1000,
  })

  const results = data?.results ?? []

  return (
    <div className="flex h-full flex-col">
      {/* Top: back + site info + search input */}
      <div className="border-b border-border p-3">
        <div className="mb-2 flex items-center gap-2">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-muted">
              <Globe className="h-3.5 w-3.5 text-foreground" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">{site.name}</p>
              <p className="truncate text-[10px] text-muted-foreground">{site.baseUrl}</p>
            </div>
          </div>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search for a manga title on ${site.name}…`}
            className="h-9 pl-8 pr-3 text-sm"
          />
        </div>
        {debounced.length >= 2 && !isLoading && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            {results.length > 0
              ? `${results.length} result${results.length === 1 ? '' : 's'} for “${debounced}”`
              : `No results for “${debounced}”`}
            {data?.method === 'madara-ajax' && ' · via search API'}
            {data?.method === 'html-scrape' && ' · via page scrape'}
          </p>
        )}
      </div>

      {/* Results */}
      <ScrollArea className="max-h-[55vh]">
        <div className="p-2">
          {debounced.length < 2 ? (
            <div className="p-8 text-center">
              <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-md bg-muted text-muted-foreground">
                <Search className="h-6 w-6" />
              </div>
              <p className="text-xs font-medium text-foreground">
                Type a manga title to search
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Search runs on <span className="font-medium text-foreground">{site.name}</span> directly.
                Pick a result to load its chapters.
              </p>
            </div>
          ) : isLoading ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
          ) : error ? (
            <div className="p-6 text-center">
              <div className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-md bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <p className="text-xs font-medium text-foreground">Search failed</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {(error as Error).message}
              </p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                This site may not support search. Try another site from the list.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="p-6 text-center">
              <div className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-md bg-muted text-muted-foreground">
                <Inbox className="h-5 w-5" />
              </div>
              <p className="text-xs font-medium text-foreground">No manga found</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Try a different title or another site.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((hit, i) => (
                <li key={`${hit.url}-${i}`}>
                  <button
                    onClick={() => onSelect(hit)}
                    className="group flex w-full items-center gap-3 rounded-md border border-border bg-background p-2.5 text-left transition-colors hover:bg-muted/50"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-muted">
                      <BookOpen className="h-4 w-4 text-foreground" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {hit.title}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {hit.url}
                      </p>
                    </div>
                    <span className="hidden shrink-0 items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1 text-[10px] font-medium text-muted-foreground transition-colors group-hover:bg-muted group-hover:text-foreground sm:inline-flex">
                      Load
                      <ArrowRight className="h-3 w-3" />
                    </span>
                    <a
                      href={hit.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      title="Open in new tab"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ScrollArea>

      {/* Footer hint */}
      <div className="border-t border-border px-3 py-2 text-center text-[10px] text-muted-foreground">
        Picking a manga loads its series URL into the parser — then hit{' '}
        <span className="font-medium text-foreground">Parse</span> to see chapters.
      </div>
    </div>
  )
}
