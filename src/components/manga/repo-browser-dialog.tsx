'use client'

/**
 * Manga Sources browser dialog — Arabic-only.
 *
 * 2-step flow:
 *   1. Pick a working Arabic manga site (with live health status)
 *   2. Search that site for a manga title → pick a result
 *
 * Picking a manga calls `onSelectSource(mangaSeriesUrl, mangaTitle)` so the
 * parent fills its URL input with the exact series page URL — ready to parse.
 *
 * Design: clean, practical, minimal — solid colors, simple borders, no
 * gradients, no sparkles, no animations beyond transition-colors.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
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

/* Arabic is the only supported language. */
const LANG = 'ar'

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
  //
  // Render via a Portal to document.body so the `fixed inset-0` overlay is
  // always relative to the viewport — not to a Framer Motion ancestor (which
  // sets `transform`/`will-change` and creates a CSS containing block that
  // breaks `position: fixed`).
  if (!open || typeof document === 'undefined') return null
  return createPortal(
    <DialogInner
      onClose={onClose}
      onSelectSource={onSelectSource}
    />,
    document.body,
  )
}

function DialogInner({
  onClose,
  onSelectSource,
}: {
  onClose: () => void
  onSelectSource: (url: string, name: string) => void
}) {
  const [step, setStep] = useState<1 | 2>(1)
  const [site, setSite] = useState<SiteEntry | null>(null)

  // Body scroll lock + Escape to close
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (step === 2) setStep(1)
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
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-3 sm:p-4"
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
              Arabic Manga Sources
            </h2>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              <button
                onClick={() => setStep(1)}
                className={`transition-colors hover:text-foreground ${step === 1 ? 'font-medium text-foreground' : ''}`}
              >
                Sites
              </button>
              {step === 2 && (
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
            <StepSite
              onPick={(s) => {
                setSite(s)
                setStep(2)
              }}
            />
          )}
          {step === 2 && site && (
            <StepSearch
              site={site}
              onBack={() => setStep(1)}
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
   Step 1 — Pick a working Arabic site
   ═══════════════════════════════════════════════════════════════════ */
function StepSite({
  onPick,
}: {
  onPick: (site: SiteEntry) => void
}) {
  const [filter, setFilter] = useState('')
  const [showAll, setShowAll] = useState(false)

  const { data, isLoading, error } = useQuery<{
    sites: SiteEntry[]
    langName: string
  }>({
    queryKey: ['repo-sites', LANG],
    queryFn: async () => {
      const res = await fetch(`/api/repos/sites?lang=${encodeURIComponent(LANG)}&health=1`)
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
      {/* Top bar: filter + count */}
      <div className="flex items-center gap-2 border-b border-border p-3">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter Arabic sites…"
            className="h-8 pl-8 pr-3 text-xs"
          />
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {working.length} working
          {cloudflare.length > 0 && ` · ${cloudflare.length} CF`}
        </span>
      </div>

      {/* List */}
      <ScrollArea className="max-h-[70vh]">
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
                Show all {sites.length} sites (including {cloudflare.length} Cloudflare-blocked, {dead.length} dead)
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
   Step 2 — Search the picked site for a manga title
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
