'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import dynamic from 'next/dynamic'
import {
  Search,
  Loader2,
  Link2,
  AlertCircle,
  Sparkles,
  FlaskConical,
  ShieldAlert,
  Lightbulb,
  Info,
  KeyRound,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  ExternalLink,
  CheckCircle2,
  BookOpen,
  Globe,
  ImageOff,
  Calendar,
  Tag,
  X,
  Zap,
  FileArchive,
  Eye,
  Fingerprint,
  Library,
  Languages,
  Server,
  ShieldCheck,
  Wifi,
  ArrowRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { useToast } from '@/hooks/use-toast'
import { useSession } from '@/lib/session'
import { motion, AnimatePresence } from 'framer-motion'
import { slideInTop, buttonHover, fadeUp, staggerContainer, EASE_OUT, scaleIn } from '@/lib/motion'
import type { MangaInfo, UnifiedSearchHit } from '@shared/types'
import { getDemoManga } from '@shared/demoData'
import {
  saveBypassCookies,
  autoFillFromSaved,
  getAllSavedBypasses,
  deleteBypassCookies,
  getDomain,
} from '@/lib/cookieJar'
import { useI18n } from '@/lib/i18n'
import { safeFetchJson } from '@/lib/safe-fetch'
import { Clock } from 'lucide-react'
import { languageFlag, languageName } from '@shared/repoSources'

// Lazy-load the repo browser dialog (kept as an "advanced" tool)
const RepoBrowserDialog = dynamic(
  () => import('@/components/manga/repo-browser-dialog').then((m) => ({ default: m.RepoBrowserDialog })),
  { ssr: false },
)

// Motion-enabled shadcn Button
const MotionButton = motion.create(Button)

const PRESETS = [
  { label: 'low', value: 40, hint: 'smallest', color: 'from-emerald-500 to-teal-500 dark:from-emerald-600 dark:to-teal-600' },
  { label: 'medium', value: 60, hint: 'balanced', color: 'from-amber-500 to-orange-500 dark:from-amber-600 dark:to-orange-600' },
  { label: 'high', value: 80, hint: 'default', color: 'from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600' },
  { label: 'max', value: 100, hint: 'best', color: 'from-violet-500 to-purple-500 dark:from-violet-600 dark:to-purple-600' },
]

const WORKER_PRESETS = [
  { label: 'slow', value: 16 },
  { label: 'normal', value: 64 },
  { label: 'fast', value: 128 },
  { label: 'max', value: 200 },
]

/** The languages surfaced as quick-pick pills. 'ar' first by user request. */
const LANGUAGES = [
  { code: 'ar', label: 'العربية', english: 'Arabic' },
  { code: 'en', label: 'English', english: 'English' },
  { code: 'all', label: 'All', english: 'All languages' },
  { code: 'ja', label: '日本語', english: 'Japanese' },
  { code: 'ko', label: '한국어', english: 'Korean' },
  { code: 'zh', label: '中文', english: 'Chinese' },
  { code: 'fr', label: 'Français', english: 'French' },
  { code: 'es', label: 'Español', english: 'Spanish' },
]

/** Quality level color indicator */
function qualityColor(q: number): string {
  if (q <= 40) return 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800'
  if (q <= 60) return 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800'
  if (q <= 80) return 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800'
  return 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50 border-violet-200 dark:border-violet-800'
}

function qualityLabel(q: number, t: (k: string, p?: Record<string, string | number>) => string): string {
  if (q <= 40) return t('parse.quality.low')
  if (q <= 60) return t('parse.quality.med')
  if (q <= 80) return t('parse.quality.high')
  return t('parse.quality.max')
}

/** Translate a language code into a localized language name. */
function langLabel(code: string, t: (k: string, p?: Record<string, string | number>) => string): string {
  switch (code) {
    case 'ar': return t('parse.lang.ar')
    case 'en': return t('parse.lang.en')
    case 'all': return t('parse.lang.allFull')
    case 'ja': return t('parse.lang.ja')
    case 'ko': return t('parse.lang.ko')
    case 'zh': return t('parse.lang.zh')
    case 'fr': return t('parse.lang.fr')
    case 'es': return t('parse.lang.es')
    default: return code
  }
}

/** Status badge color map */
function statusBadge(status: string) {
  switch (status) {
    case 'completed':
      return { text: 'Completed', cls: 'border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30' }
    case 'ongoing':
      return { text: 'Ongoing', cls: 'border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/30' }
    case 'hiatus':
      return { text: 'Hiatus', cls: 'border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-400 bg-violet-50/50 dark:bg-violet-950/30' }
    case 'cancelled':
      return { text: 'Cancelled', cls: 'border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-400 bg-rose-50/50 dark:bg-rose-950/30' }
    default:
      return { text: status, cls: 'border-border text-muted-foreground' }
  }
}

export function ParseCard() {
  const { url, setUrl, parsing, parseError, manga, setManga, setParsing, settings, setSettings, searchLang, setSearchLang } = useSession()
  const { toast } = useToast()
  const { t } = useI18n()

  // Unified search state
  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<UnifiedSearchHit[]>([])
  const [searchMeta, setSearchMeta] = useState<{ sitesChecked: number; sitesOk: number; mangadexIncluded: boolean } | null>(null)
  const [searchError, setSearchError] = useState<string | null>(null)

  // Manual cookie bypass
  const [manualOpen, setManualOpen] = useState(false)
  const [manualCookies, setManualCookies] = useState('')
  const [manualUA, setManualUA] = useState('')
  const [savedBypasses, setSavedBypasses] = useState<Array<{ domain: string; entry: any }>>([])

  // Advanced (paste URL) panel
  const [advancedOpen, setAdvancedOpen] = useState(false)

  // Repo browser dialog
  const [repoOpen, setRepoOpen] = useState(false)

  // Error state for local rendering
  const [errorPayload, setErrorPayload] = useState<any>(null)
  const [bypassing, setBypassing] = useState(false)

  // Settings tab
  const [settingsTab, setSettingsTab] = useState('quality')

  // Check if there's a saved bypass for current domain
  const currentDomain = url ? getDomain(url) : ''
  const hasSavedBypass = savedBypasses.some(b => b.domain === currentDomain)

  // Load saved bypasses on mount + refresh when the Cookie Jar modal changes them
  useEffect(() => {
    const refresh = () => setSavedBypasses(getAllSavedBypasses())
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', refresh)
    const id = setInterval(refresh, 15000)
    return () => {
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', refresh)
      clearInterval(id)
    }
  }, [])

  // Auto-fill from saved cookies when URL changes
  useEffect(() => {
    if (url) {
      const saved = autoFillFromSaved(url)
      if (saved) {
        setManualCookies(saved.cookies)
        setManualUA(saved.userAgent)
      }
    }
  }, [url])

  // ---- Unified search across all working sites for the selected language ----
  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim()) return
    setSearching(true)
    setSearchError(null)
    setSearchResults([])
    setSearchMeta(null)

    try {
      const r = await safeFetchJson<any>('/api/manga/unified-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery.trim(), lang: searchLang }),
      })
      const data = r.data || {}

      if (!r.ok) {
        setSearchError(data?.error || r.error || t('parse.searchFailed'))
        return
      }

      setSearchResults(data.results || [])
      setSearchMeta({
        sitesChecked: data.sitesChecked ?? 0,
        sitesOk: data.sitesOk ?? 0,
        mangadexIncluded: !!data.mangadexIncluded,
      })
      if (!data.results?.length) {
        setSearchError(t('parse.noResultsInLang', { count: data.sitesOk ?? 0, lang: langLabel(searchLang, t) }))
      }
    } catch (e: any) {
      setSearchError(e?.message || t('parse.searchFailed'))
    } finally {
      setSearching(false)
    }
  }, [searchQuery, searchLang, t])

  // Select a search result → auto-parse the series URL → chapters load
  const handleSelectResult = useCallback(async (hit: UnifiedSearchHit) => {
    setUrl(hit.url)
    setParsing(true, null)
    setErrorPayload(null)
    setSearchResults([])
    setSearchQuery('')

    try {
      const r = await safeFetchJson<any>('/api/manga/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: hit.url }),
      })
      const data = r.data || {}
      if (!r.ok) {
        setErrorPayload(data?.error ? data : { error: r.error || t('parse.parseError'), kind: 'network', detail: r.text?.slice(0, 300) })
        setParsing(false, data?.error || r.error || t('parse.parseError'))
        // Re-open advanced panel so the user can use bypass options
        setAdvancedOpen(true)
        return
      }
      setManga(data)
      setParsing(false)
      toast({
        title: t('parse.loaded'),
        description: t('parse.loadedDesc', { title: data.title, count: data.chapters?.length ?? 0, source: hit.source.name }),
      })
    } catch (e: any) {
      setErrorPayload({ error: t('parse.networkError'), kind: 'network', detail: e?.message })
      setParsing(false, e?.message)
      setAdvancedOpen(true)
    }
  }, [setUrl, setParsing, setManga, toast, t])

  // ---- Parse URL (advanced mode) ----
  const handleParse = useCallback(async () => {
    if (!url.trim()) return
    setParsing(true, null)
    setErrorPayload(null)

    const useManual = manualCookies.trim() && manualOpen

    try {
      const r = await safeFetchJson<any>('/api/manga/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          forceBrowser: bypassing,
          manualCookies: useManual ? manualCookies : undefined,
          manualUserAgent: useManual ? manualUA : undefined,
        }),
      })
      const data = r.data || {}

      if (!r.ok) {
        setErrorPayload(data?.error ? data : { error: r.error || t('parse.parseError'), kind: 'network', detail: r.text?.slice(0, 300) })
        setParsing(false, data?.error || data?.detail || r.error || t('parse.parseError'))
        if (useManual) {
          saveBypassCookies(url, manualCookies, manualUA)
          setSavedBypasses(getAllSavedBypasses())
        }
        return
      }

      setManga(data)
      setParsing(false)
      toast({ title: t('parse.loaded'), description: t('parse.loadedShort', { title: data.title, count: data.chapters?.length ?? 0 }) })
      if (useManual) {
        saveBypassCookies(url, manualCookies, manualUA)
        setSavedBypasses(getAllSavedBypasses())
      }
    } catch (e: any) {
      setErrorPayload({ error: t('parse.networkError'), kind: 'network', detail: e?.message || String(e) })
      setParsing(false, e?.message)
    }
  }, [url, bypassing, manualCookies, manualUA, manualOpen, setParsing, setManga, toast, t])

  // Demo mode
  const handleDemo = useCallback(() => {
    const demo = getDemoManga()
    setUrl('https://demo.local/series/sample-series')
    setManga(demo)
    toast({ title: t('parse.demoLoaded'), description: t('parse.demoChapters', { count: demo.chapters.length }) })
  }, [setUrl, setManga, toast, t])

  // ---- Render ----
  const isCf = errorPayload?.kind === 'cloudflare'
  const isBlocked = errorPayload?.kind === 'blocked'
  const activeLang = LANGUAGES.find(l => l.code === searchLang) || LANGUAGES[0]

  return (
    <div className="flex flex-col rounded-xl border border-border bg-card overflow-hidden">
      {/* Header — clean, focused on search */}
      <div className="flex items-center justify-between border-b border-border p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600 text-white">
            <Search className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t('parse.header.title')}</h3>
            <p className="text-[11px] text-muted-foreground">{t('parse.header.subtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {hasSavedBypass && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <KeyRound className="h-2.5 w-2.5" />
                    {t('cookieJar.saved')}
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  <p>{t('parse.savedBypass.tooltip', { domain: currentDomain })}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          <Button size="sm" variant="outline" className="h-8 gap-1 text-xs" onClick={handleDemo}>
            <FlaskConical className="h-3.5 w-3.5" /> {t('parse.demo')}
          </Button>
        </div>
      </div>

      {/* ─── Step 1: Language picker ─── */}
      <div className="border-b border-border/60 bg-gradient-to-r from-rose-50/30 to-pink-50/20 dark:from-rose-950/10 dark:to-pink-950/5 p-3">
        <div className="flex items-center gap-1.5 mb-2">
          <Languages className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t('parse.step1.short')}
          </span>
          <span className="ms-auto text-[10px] text-muted-foreground">
            {t('parse.searchingSources', { lang: langLabel(activeLang.code, t) })}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {LANGUAGES.map((l) => {
            const isActive = searchLang === l.code
            return (
              <motion.button
                key={l.code}
                onClick={() => {
                  setSearchLang(l.code)
                  // Clear results when language changes — they're lang-specific
                  if (searchResults.length) {
                    setSearchResults([])
                    setSearchMeta(null)
                  }
                }}
                whileHover={{ y: -1, transition: { duration: 0.12 } }}
                whileTap={{ scale: 0.96, transition: { duration: 0.08 } }}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
                  isActive
                    ? 'border-rose-400 bg-gradient-to-r from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600 text-white shadow-sm shadow-rose-500/20'
                    : 'border-border bg-background text-muted-foreground hover:border-rose-300 hover:text-rose-600 dark:hover:border-rose-700 dark:hover:text-rose-400'
                }`}
              >
                <span className="text-[12px] leading-none">{languageFlag(l.code)}</span>
                <span>{l.code === 'all' ? t('parse.lang.all') : l.label}</span>
              </motion.button>
            )
          })}
        </div>
      </div>

      {/* ─── Step 2: Search box ─── */}
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-1.5">
          <Search className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t('parse.step2.short')}
          </span>
        </div>
        <div className="relative">
          <Globe className="absolute start-3 top-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            data-action="url-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('parse.searchInputPlaceholder')}
            className="h-11 ps-10 pe-10 text-sm"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchQuery.trim()) handleSearch()
            }}
          />
          {searchQuery && (
            <button
              onClick={() => { setSearchQuery(''); setSearchResults([]); setSearchMeta(null); setSearchError(null) }}
              className="absolute end-3 top-1/2 -translate-y-1/2 h-5 w-5 grid place-items-center rounded-full bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <Button
          data-action="parse"
          className="w-full h-11 gap-2 text-sm font-medium bg-gradient-to-r from-rose-600 to-pink-600 dark:from-rose-500 dark:to-pink-500 hover:from-rose-700 hover:to-pink-700 dark:hover:from-rose-600 dark:hover:to-pink-600"
          disabled={!searchQuery.trim() || searching}
          onClick={handleSearch}
        >
          {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {searching ? t('parse.searchingSites') : t('parse.searchLangSites', { lang: langLabel(activeLang.code, t) })}
        </Button>

        {/* Search meta — shows how many sites were checked/working */}
        {searchMeta && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="flex flex-wrap items-center gap-1.5 text-[10px]"
          >
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-200/40 dark:ring-emerald-800/20">
              <ShieldCheck className="h-2.5 w-2.5" />
              {t('parse.sitesWorking', { count: searchMeta.sitesOk })}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-muted/50 px-1.5 py-0.5 font-medium text-muted-foreground ring-1 ring-border/30">
              <Server className="h-2.5 w-2.5" />
              {t('parse.sitesTotal', { count: searchMeta.sitesChecked })}
            </span>
            {searchMeta.mangadexIncluded && (
              <span className="inline-flex items-center gap-1 rounded-md bg-violet-50 dark:bg-violet-950/40 px-1.5 py-0.5 font-medium text-violet-700 dark:text-violet-400 ring-1 ring-violet-200/40 dark:ring-violet-800/20">
                <BookOpen className="h-2.5 w-2.5" />
                + MangaDex
              </span>
            )}
            <span className="ms-auto inline-flex items-center gap-1 text-muted-foreground">
              <Wifi className="h-2.5 w-2.5" />
              {t('parse.healthySitesOnly')}
            </span>
          </motion.div>
        )}

        {/* Search error */}
        {searchError && !searching && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 dark:border-rose-800 dark:bg-rose-950/20">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              <span className="text-xs text-rose-700 dark:text-rose-300">{searchError}</span>
            </div>
          </div>
        )}

        {/* Search results — from all working sites, with site badge */}
        {searchResults.length > 0 && (
          <motion.div
            variants={staggerContainer(0.05, 0.02)}
            initial="hidden"
            animate="visible"
            className="space-y-2 max-h-[30rem] overflow-y-auto custom-scrollbar pr-1"
          >
            <div className="flex items-center justify-between sticky top-0 bg-card/95 backdrop-blur-sm py-1 z-10">
              <span className="text-[11px] font-semibold text-muted-foreground">
                {t('parse.results', { count: searchResults.length })}
              </span>
              <span className="text-[10px] text-muted-foreground">{t('parse.clickToLoad')}</span>
            </div>
            {searchResults.map((r, idx) => (
              <motion.div
                key={`${r.url}-${idx}`}
                variants={fadeUp}
                whileHover={{
                  y: -2,
                  transition: { duration: 0.18, ease: EASE_OUT },
                }}
                className="group flex gap-3 rounded-xl border border-border/40 bg-card p-3 cursor-pointer transition-all hover:border-rose-300/60 dark:hover:border-rose-700/50 hover:bg-gradient-to-r hover:from-rose-50/40 hover:to-pink-50/20 dark:hover:from-rose-950/20 dark:hover:to-pink-950/10 hover:shadow-md hover:shadow-rose-500/5"
                onClick={() => handleSelectResult(r)}
              >
                {/* Cover (MangaDex results have it; native hits show site initial) */}
                <div className="h-[4.5rem] w-[3.2rem] shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-violet-100 to-pink-100 dark:from-violet-950/30 dark:to-pink-950/30 shadow-sm">
                  {r.coverUrl ? (
                    <img
                      src={r.coverUrl}
                      alt={r.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-[10px] font-bold uppercase text-muted-foreground">
                      {r.source.name.slice(0, 2)}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-1.5">
                    <h4 className="truncate text-sm font-bold text-foreground group-hover:text-rose-700 dark:group-hover:text-rose-400 transition-colors flex-1">
                      {r.title}
                    </h4>
                    {/* Source site badge */}
                    <span className={`shrink-0 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-bold ring-1 ${
                      r.source.kind === 'mangadex'
                        ? 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-400 ring-violet-200/50 dark:ring-violet-800/30'
                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 ring-emerald-200/50 dark:ring-emerald-800/30'
                    }`}>
                      {r.source.kind === 'mangadex' ? <BookOpen className="h-2.5 w-2.5" /> : <Server className="h-2.5 w-2.5" />}
                      {r.source.name}
                    </span>
                  </div>
                  {r.description && (
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground leading-relaxed">
                      {r.description}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    {r.tags?.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-0.5 rounded-md bg-muted/50 px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground ring-1 ring-border/30"
                      >
                        <Tag className="h-2 w-2 opacity-60" />{tag}
                      </span>
                    ))}
                    <div className="flex items-center gap-1 ms-auto">
                      {r.year && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-violet-50/60 dark:bg-violet-950/30 px-1.5 py-0.5 text-[9px] font-semibold text-violet-700 dark:text-violet-400 ring-1 ring-violet-200/40 dark:ring-violet-800/30">
                          <Calendar className="h-2.5 w-2.5" /> {r.year}
                        </span>
                      )}
                      {r.lastChapter && r.lastChapter !== '?' && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-muted/50 px-1.5 py-0.5 text-[9px] text-muted-foreground ring-1 ring-border/30">
                          <BookOpen className="h-2.5 w-2.5 opacity-60" /> {t('parse.chapterShort')} {r.lastChapter}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {/* Arrow */}
                <div className="shrink-0 self-center">
                  <div className="grid h-7 w-7 place-items-center rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}

        {/* Loading state inside search results area */}
        {searching && (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3 rounded-xl border border-border/40 bg-card p-3 animate-pulse">
                <div className="h-[4.5rem] w-[3.2rem] shrink-0 rounded-lg bg-muted" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3 w-2/3 rounded bg-muted" />
                  <div className="h-2 w-full rounded bg-muted/60" />
                  <div className="h-2 w-1/2 rounded bg-muted/40" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ─── Advanced: Paste URL directly (collapsible) ─── */}
        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <CollapsibleTrigger asChild>
            <button className="group flex w-full items-center gap-2 rounded-lg border border-dashed border-border bg-muted/20 px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground">
              <Link2 className="h-3.5 w-3.5" />
              {t('parse.advanced')}
              <span className="ms-auto flex items-center gap-1 text-[10px]">
                {advancedOpen ? t('parse.hide') : t('parse.show')}
                {advancedOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </span>
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2">
            <div className="rounded-xl border border-border/60 bg-muted/10 p-3 space-y-3">
              <div className="relative">
                <Globe className="absolute start-3 top-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://your-manga-site.com/series/title"
                  className="h-10 ps-10 text-sm bg-background"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && url.trim()) handleParse()
                  }}
                />
              </div>
              <Button
                variant="outline"
                className="w-full h-10 gap-2 text-sm"
                disabled={!url.trim() || parsing}
                onClick={handleParse}
              >
                {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                {parsing ? t('parse.parsing') : t('parse.parseUrl')}
              </Button>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-muted-foreground">{t('parse.try')}</span>
                {[
                  { label: 'MangaDex', url: 'https://mangadex.org/title/' },
                  { label: 'Manga4Life', url: 'https://manga4life.com/manga/' },
                  { label: 'Bato.to', url: 'https://bato.to/series/' },
                ].map((s) => (
                  <button
                    key={s.label}
                    onClick={() => setUrl(s.url)}
                    className="rounded-md bg-muted/50 px-2 py-1 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  >
                    {s.label}
                  </button>
                ))}
                <button
                  onClick={() => setRepoOpen(true)}
                  className="ms-auto inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[10px] font-medium text-foreground hover:bg-muted transition-colors"
                >
                  <Library className="h-3 w-3" />
                  {t('parse.browseSources')}
                </button>
              </div>

              {/* Manual cookie bypass — inside advanced */}
              <Collapsible open={manualOpen} onOpenChange={setManualOpen}>
                <CollapsibleTrigger asChild>
                  <button className="group flex w-full items-center gap-2 rounded-lg border border-amber-200/60 bg-amber-50/50 px-3 py-2 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-100/60 dark:border-amber-800/50 dark:bg-amber-950/20 dark:text-amber-400 dark:hover:bg-amber-900/30">
                    <KeyRound className="h-3.5 w-3.5" />
                    {t('parse.cookieBypass')}
                    {savedBypasses.length > 0 && (
                      <span className="ms-1 rounded-full bg-amber-200/70 px-1.5 text-[9px] font-bold text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                        {savedBypasses.length}
                      </span>
                    )}
                    <span className="ms-auto flex items-center gap-1 text-[10px] font-normal text-muted-foreground">
                      {manualOpen ? t('parse.hide') : t('parse.show')}
                      {manualOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </span>
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2">
                  <div className="rounded-xl border border-amber-200/50 bg-amber-50/30 p-3 dark:border-amber-800/40 dark:bg-amber-950/10">
                    <div className="space-y-2.5">
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <Label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                            <KeyRound className="h-3 w-3" />
                            {t('cookieJar.cookies')}
                          </Label>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={async () => {
                                try {
                                  const text = await navigator.clipboard.readText()
                                  if (text) {
                                    setManualCookies(text)
                                    toast({ title: t('parse.pasteClipboard') })
                                  } else {
                                    toast({ title: t('parse.clipboardEmpty'), variant: 'destructive' })
                                  }
                                } catch {
                                  toast({ title: t('parse.clipboardUnavailable'), variant: 'destructive' })
                                }
                              }}
                              className="flex items-center gap-1 rounded-md bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 transition-colors hover:bg-background dark:text-amber-400"
                            >
                              <ClipboardPaste className="h-3 w-3" />
                              {t('common.paste')}
                            </button>
                            {manualCookies && (
                              <button
                                onClick={() => setManualCookies('')}
                                className="flex items-center gap-1 rounded-md bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-background hover:text-rose-600"
                              >
                                <X className="h-3 w-3" />
                                {t('common.clear')}
                              </button>
                            )}
                          </div>
                        </div>
                        <Textarea
                          value={manualCookies}
                          onChange={(e) => setManualCookies(e.target.value)}
                          placeholder="cf_clearance=abc123; session_id=xyz; ..."
                          className="h-16 resize-none font-mono text-[10px] bg-background"
                        />
                      </div>
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <Label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                            <Fingerprint className="h-3 w-3" />
                            {t('parse.userAgent')}
                          </Label>
                          <button
                            onClick={() => {
                              setManualUA(navigator.userAgent)
                              toast({ title: t('parse.filledUserAgent') })
                            }}
                            className="flex items-center gap-1 rounded-md bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 transition-colors hover:bg-background dark:text-amber-400"
                          >
                            <Fingerprint className="h-3 w-3" />
                            {t('parse.useMine')}
                          </button>
                        </div>
                        <Input
                          value={manualUA}
                          onChange={(e) => setManualUA(e.target.value)}
                          placeholder={t('parse.userAgentPlaceholder')}
                          className="h-8 font-mono text-[10px] bg-background"
                        />
                      </div>
                    </div>

                    {savedBypasses.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {t('parse.savedCount', { count: savedBypasses.length })}
                          </span>
                          <span className="text-[10px] text-muted-foreground">{t('parse.clickToFill')}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {savedBypasses.map(({ domain, entry }) => {
                            const isActive = currentDomain === domain
                            return (
                              <TooltipProvider key={domain} delayDuration={300}>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <button
                                      onClick={() => {
                                        setManualCookies(entry.cookies)
                                        setManualUA(entry.userAgent)
                                        toast({ title: t('parse.autoFilled'), description: t('parse.loadedSession', { domain }) })
                                      }}
                                      className={`group flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-medium transition-all ${
                                        isActive
                                          ? 'border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-700 dark:bg-amber-900/40 dark:text-amber-200'
                                          : 'border-border/60 bg-background/60 text-foreground hover:border-amber-300 hover:bg-amber-50 dark:hover:border-amber-700 dark:hover:bg-amber-950/30'
                                      }`}
                                    >
                                      <Globe className="h-2.5 w-2.5 text-amber-500" />
                                      {domain}
                                      <span
                                        role="button"
                                        tabIndex={0}
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          deleteBypassCookies(domain)
                                          setSavedBypasses(getAllSavedBypasses())
                                          toast({ title: t('parse.deletedDomain', { domain }) })
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === ' ') {
                                            e.stopPropagation()
                                            deleteBypassCookies(domain)
                                            setSavedBypasses(getAllSavedBypasses())
                                          }
                                        }}
                                        className="me-0.5 grid h-3.5 w-3.5 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-rose-100 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-950/50"
                                        aria-label={t('parse.deleteDomain', { domain })}
                                      >
                                        <X className="h-2.5 w-2.5" />
                                      </span>
                                    </button>
                                  </TooltipTrigger>
                                  <TooltipContent className="text-xs">
                                    <p className="font-semibold">{domain}</p>
                                    <p className="text-muted-foreground">
                                      {t('parse.savedDate', { date: new Date(entry.savedAt).toLocaleDateString() })}
                                    </p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Error display for advanced parse */}
              <AnimatePresence>
                {(isCf || isBlocked || errorPayload?.kind === 'http_error' || errorPayload?.kind === 'network' || errorPayload?.kind === 'manual_failed') && (
                  <motion.div
                    key="error-panel"
                    initial={slideInTop.hidden}
                    animate={slideInTop.visible}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.25 }}
                    className={`rounded-xl p-3 ${
                      isCf
                        ? 'bg-gradient-to-r from-amber-50/60 to-amber-50/30 dark:from-amber-950/30 dark:to-amber-950/15 border border-amber-200/60 dark:border-amber-800/40'
                        : isBlocked
                          ? 'bg-gradient-to-r from-rose-50/60 to-rose-50/30 dark:from-rose-950/30 dark:to-rose-950/15 border border-rose-200/60 dark:border-rose-800/40'
                          : 'bg-rose-50/40 dark:bg-rose-950/20 border border-rose-200/40 dark:border-rose-800/30'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <ShieldAlert className={`h-4 w-4 shrink-0 ${isCf ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'}`} />
                      <div className="min-w-0 space-y-1.5">
                        <p className="text-xs font-bold text-foreground">
                          {isCf ? t('parse.cloudflareProtected') : isBlocked ? t('parse.requestBlocked') : errorPayload?.error || t('parse.errorFallback')}
                        </p>
                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                          {errorPayload?.detail || errorPayload?.hint || t('parse.parseErrorDetail')}
                        </p>

                        {isCf && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <MotionButton
                              size="sm"
                              className="h-7 gap-1 text-[11px] bg-gradient-to-r from-rose-600 to-pink-600 dark:from-rose-500 dark:to-pink-500 text-white"
                              onClick={() => { setBypassing(true); handleParse() }}
                              whileHover={buttonHover.whileHover}
                              whileTap={buttonHover.whileTap}
                            >
                              <Sparkles className="h-3 w-3" /> {t('parse.retryBypass')}
                            </MotionButton>
                            <MotionButton
                              size="sm"
                              variant="outline"
                              className="h-7 gap-1 text-[11px] border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
                              onClick={() => setManualOpen(true)}
                              whileHover={buttonHover.whileHover}
                              whileTap={buttonHover.whileTap}
                            >
                              <KeyRound className="h-3 w-3" /> {t('parse.cookieBypass')}
                            </MotionButton>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>

      {/* Settings tabs */}
      <div className="border-t border-border">
        <Tabs value={settingsTab} onValueChange={setSettingsTab}>
          <TabsList className="h-9 w-full justify-start rounded-none border-b border-border bg-muted/30 px-2">
            <TabsTrigger value="quality" className="h-7 text-[11px]">
              {t('settings.quality')}
            </TabsTrigger>
            <TabsTrigger value="concurrency" className="h-7 text-[11px]">
              {t('settings.speed')}
            </TabsTrigger>
            <TabsTrigger value="format" className="h-7 text-[11px]">
              {t('settings.format')}
            </TabsTrigger>
            <TabsTrigger value="metadata" className="h-7 text-[11px]">
              {t('settings.metadata')}
            </TabsTrigger>
          </TabsList>

          {/* Quality tab */}
          <TabsContent value="quality" className="p-3 pt-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{t('settings.quality.label')}</span>
              <div className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium border ${qualityColor(settings.quality)}`}>
                <Eye className="h-2.5 w-2.5" />
                {qualityLabel(settings.quality, t)} · q{settings.quality}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => setSettings({ quality: p.value })}
                  className={`flex-1 rounded-md px-2 py-2 text-[11px] font-medium transition-colors ${
                    settings.quality === p.value
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <div>{t(`parse.quality.${p.label}`)}</div>
                  <div className="text-[9px] opacity-70">{t(`parse.quality.hint.${p.hint}`)}</div>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <Slider
                value={[settings.quality]}
                onValueChange={(v) => setSettings({ quality: v[0] })}
                min={1}
                max={100}
                step={1}
                className="flex-1"
              />
              <Badge variant="outline" className={`border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 font-mono tabular-nums`}>
                q{settings.quality}
              </Badge>
            </div>
          </TabsContent>

          {/* Concurrency tab */}
          <TabsContent value="concurrency" className="p-3 pt-2 space-y-3 bg-gradient-to-r from-amber-50/10 to-orange-50/5 dark:from-amber-950/5 dark:to-orange-950/3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{t('parse.downloadSpeed')}</span>
              <div className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                <Zap className="h-2.5 w-2.5" />
                {settings.workers <= 16 ? t('parse.workers.slow') : settings.workers <= 64 ? t('parse.workers.normal') : settings.workers <= 128 ? t('parse.workers.fast') : t('parse.quality.max')} · {settings.workers}w
              </div>
            </div>
            <div className="flex items-center gap-2">
              {WORKER_PRESETS.map((p) => (
                <motion.button
                  key={p.label}
                  onClick={() => setSettings({ workers: p.value })}
                  whileHover={{ y: -1, transition: { duration: 0.12 } }}
                  whileTap={{ scale: 0.97, transition: { duration: 0.08 } }}
                  className={`flex-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-all ${
                    settings.workers === p.value
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-600 dark:to-orange-600 text-white shadow-sm shadow-amber-500/20'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <div>{t(`parse.workers.${p.label}`)}</div>
                  <div className="text-[9px] opacity-70">{t('parse.workers.count', { count: p.value })}</div>
                </motion.button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <Slider
                value={[settings.workers]}
                onValueChange={(v) => setSettings({ workers: v[0] })}
                min={1}
                max={200}
                step={1}
                className="flex-1"
              />
              <Badge variant="outline" className="border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 font-mono tabular-nums">
                {t('parse.workers.count', { count: settings.workers })}
              </Badge>
            </div>
          </TabsContent>

          {/* Format tab */}
          <TabsContent value="format" className="p-3 pt-2 space-y-3 bg-gradient-to-r from-violet-50/10 to-pink-50/5 dark:from-violet-950/5 dark:to-pink-950/3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{t('settings.format.label')}</span>
              <div className="inline-flex items-center gap-1 rounded-full bg-violet-50 dark:bg-violet-950/50 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-800">
                {settings.format === 'pdf' && <BookOpen className="h-2.5 w-2.5" />}
                {settings.format === 'cbz' && <FileArchive className="h-2.5 w-2.5" />}
                {settings.format === 'zip' && <Globe className="h-2.5 w-2.5" />}
                {settings.format.toUpperCase()}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'pdf', label: 'PDF', descKey: 'parse.format.pdf.desc', Icon: BookOpen },
                { value: 'cbz', label: 'CBZ', descKey: 'parse.format.cbz.desc', Icon: FileArchive },
                { value: 'zip', label: 'ZIP', descKey: 'parse.format.zip.desc', Icon: Globe },
              ].map((f) => (
                <motion.button
                  key={f.value}
                  onClick={() => setSettings({ format: f.value as any })}
                  whileHover={{ y: -2, transition: { duration: 0.15 } }}
                  whileTap={{ scale: 0.97, transition: { duration: 0.08 } }}
                  className={`rounded-xl px-3 py-3 text-center transition-all ${
                    settings.format === f.value
                      ? 'bg-gradient-to-r from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600 text-white shadow-md shadow-rose-500/20 ring-2 ring-rose-500/30'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <div className={`grid h-6 w-6 mx-auto place-items-center rounded-md ${
                    settings.format === f.value
                      ? 'bg-white/20 text-white'
                      : 'bg-muted/60 text-muted-foreground'
                  }`}>
                    <f.Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="mt-1 text-xs font-bold">{f.label}</div>
                  <div className="text-[9px] opacity-70">{t(f.descKey)}</div>
                </motion.button>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-lg bg-gradient-to-r from-violet-50/30 to-pink-50/20 dark:from-violet-950/15 dark:to-pink-950/10 p-3 ring-1 ring-border/30">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <div>
                  <div className="text-xs font-semibold text-foreground">{t('settings.batchZip')}</div>
                  <div className="text-[10px] text-muted-foreground">{t('parse.batchZipDesc')}</div>
                </div>
              </div>
              <button
                onClick={() => setSettings({ batchZip: !settings.batchZip })}
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  settings.batchZip
                    ? 'bg-gradient-to-r from-violet-500 to-pink-500'
                    : 'bg-muted'
                }`}
              >
                <motion.div
                  animate={{ x: settings.batchZip ? 20 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm"
                />
              </button>
            </div>
          </TabsContent>

          {/* PDF Metadata tab */}
          <TabsContent value="metadata" className="p-3 pt-2 space-y-3 bg-gradient-to-r from-rose-50/10 to-pink-50/5 dark:from-rose-950/5 dark:to-pink-950/3">
            <div className="rounded-lg bg-gradient-to-r from-rose-50/30 to-pink-50/20 dark:from-rose-950/10 dark:to-pink-950/5 p-3 border border-border/30">
              <div className="flex items-center gap-1.5 mb-2">
                <Info className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  {t('parse.pdfMetadataInfo')}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t('parse.pdfMetadataDesc')}
              </p>
            </div>
            <div className="space-y-2">
              <div className="space-y-1">
                <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{t('parse.titleField')}</Label>
                <Input
                  value={settings.pdfMetadata?.title || ''}
                  onChange={(e) => setSettings({
                    pdfMetadata: { ...settings.pdfMetadata, title: e.target.value },
                  })}
                  placeholder={t('parse.titlePlaceholder')}
                  className="h-8 text-xs bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{t('settings.metadata.author')}</Label>
                <Input
                  value={settings.pdfMetadata?.author || ''}
                  onChange={(e) => setSettings({
                    pdfMetadata: { ...settings.pdfMetadata, author: e.target.value },
                  })}
                  placeholder={t('parse.authorPlaceholder')}
                  className="h-8 text-xs bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">{t('settings.metadata.subject')}</Label>
                <Input
                  value={settings.pdfMetadata?.subject || ''}
                  onChange={(e) => setSettings({
                    pdfMetadata: { ...settings.pdfMetadata, subject: e.target.value },
                  })}
                  placeholder={t('parse.subjectPlaceholder')}
                  className="h-8 text-xs bg-background"
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Instruction footer */}
      <div className="border-t border-border/30 bg-gradient-to-r from-muted/30 to-muted/20 px-4 py-2.5 mt-auto">
        <p className="text-[10px] text-muted-foreground leading-relaxed">
          {t('parse.footerHint', { lang: langLabel(activeLang.code, t) })}
        </p>
      </div>

      {/* Repo browser dialog — kept as an advanced tool for browsing sources */}
      <RepoBrowserDialog
        open={repoOpen}
        onClose={() => setRepoOpen(false)}
        onSelectSource={(baseUrl, sourceName) => {
          setUrl(baseUrl)
          setAdvancedOpen(true)
          toast({
            title: t('parse.loadedSource', { source: sourceName }),
            description: t('parse.pasteUrlHint'),
          })
        }}
      />
    </div>
  )
}
