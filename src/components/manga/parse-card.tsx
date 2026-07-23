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
  Star,
  Calendar,
  Tag,
  X,
  Command,
  Zap,
  FileArchive,
  Eye,
  Heart,
  Fingerprint,
  Library,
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
import { slideInTop, fadeIn, buttonHover, fadeUp, staggerContainer, EASE_OUT, scaleIn } from '@/lib/motion'
import type { MangaInfo, MangaSearchResult } from '@shared/types'
import { getDemoManga } from '@shared/demoData'
import {
  saveBypassCookies,
  autoFillFromSaved,
  getAllSavedBypasses,
  deleteBypassCookies,
  getDomain,
} from '@/lib/cookieJar'
import { Clock, Trash2 } from 'lucide-react'

// Lazy-load the repo browser dialog (heavy: react-query + ~12KB UI)
const RepoBrowserDialog = dynamic(
  () => import('@/components/manga/repo-browser-dialog').then((m) => ({ default: m.RepoBrowserDialog })),
  { ssr: false },
)

// Motion-enabled shadcn Button
const MotionButton = motion.create(Button)

const PRESETS = [
  { label: 'Low', value: 40, hint: 'Smallest files', color: 'from-emerald-500 to-teal-500 dark:from-emerald-600 dark:to-teal-600' },
  { label: 'Medium', value: 60, hint: 'Balanced', color: 'from-amber-500 to-orange-500 dark:from-amber-600 dark:to-orange-600' },
  { label: 'High', value: 80, hint: 'Default', color: 'from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600' },
  { label: 'Max', value: 100, hint: 'Best quality', color: 'from-violet-500 to-purple-500 dark:from-violet-600 dark:to-purple-600' },
]

const WORKER_PRESETS = [
  { label: 'Slow', value: 16 },
  { label: 'Normal', value: 64 },
  { label: 'Fast', value: 128 },
  { label: 'Max', value: 200 },
]

/** Quality level color indicator */
function qualityColor(q: number): string {
  if (q <= 40) return 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800'
  if (q <= 60) return 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800'
  if (q <= 80) return 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800'
  return 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50 border-violet-200 dark:border-violet-800'
}

function qualityLabel(q: number): string {
  if (q <= 40) return 'Low'
  if (q <= 60) return 'Med'
  if (q <= 80) return 'High'
  return 'Max'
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
  const { url, setUrl, parsing, parseError, manga, setManga, setParsing, settings, setSettings } = useSession()
  const { toast } = useToast()

  // Search state
  const [searchMode, setSearchMode] = useState<'url' | 'search'>('url')
  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<MangaSearchResult[]>([])
  const [searchError, setSearchError] = useState<string | null>(null)

  // Manual cookie bypass
  const [manualOpen, setManualOpen] = useState(false)
  const [manualCookies, setManualCookies] = useState('')
  const [manualUA, setManualUA] = useState('')
  const [savedBypasses, setSavedBypasses] = useState<Array<{ domain: string; entry: any }>>([])

  // Repo browser dialog
  const [repoOpen, setRepoOpen] = useState(false)

  // Error state for local rendering
  const [errorPayload, setErrorPayload] = useState<any>(null)
  const [bypassing, setBypassing] = useState(false)
  const [bypassStage, setBypassStage] = useState<string | null>(null)

  // Settings tab
  const [settingsTab, setSettingsTab] = useState('quality')

  // Check if there's a saved bypass for current domain
  const currentDomain = url ? getDomain(url) : ''
  const hasSavedBypass = savedBypasses.some(b => b.domain === currentDomain)

  // Load saved bypasses on mount + refresh when the Cookie Jar modal changes them
  useEffect(() => {
    const refresh = () => setSavedBypasses(getAllSavedBypasses())
    refresh()
    // Refresh on window focus (e.g. after closing the Cookie Jar modal)
    window.addEventListener('focus', refresh)
    // Refresh on storage events from other tabs
    window.addEventListener('storage', refresh)
    // Poll every 2s so changes from the Cookie Jar modal propagate without a reload
    const id = setInterval(refresh, 2000)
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

  // ---- Parse URL ----
  const handleParse = useCallback(async () => {
    if (!url.trim()) return
    setParsing(true, null)
    setErrorPayload(null)

    // Check for manual cookies
    const useManual = manualCookies.trim() && manualOpen

    try {
      const res = await fetch('/api/manga/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          forceBrowser: bypassing,
          manualCookies: useManual ? manualCookies : undefined,
          manualUserAgent: useManual ? manualUA : undefined,
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        setErrorPayload(data)
        setParsing(false, data?.error || data?.detail || 'Parse failed')
        // Save manual cookies if user provided them (even if they didn't work)
        if (useManual) {
          saveBypassCookies(url, manualCookies, manualUA)
          setSavedBypasses(getAllSavedBypasses())
        }
        return
      }

      // Success
      setManga(data)
      setParsing(false)
      toast({ title: 'Loaded', description: `${data.title} — ${data.chapters?.length ?? 0} chapters` })
      // Save cookies on success
      if (useManual) {
        saveBypassCookies(url, manualCookies, manualUA)
        setSavedBypasses(getAllSavedBypasses())
      }
    } catch (e: any) {
      setErrorPayload({ error: 'Network error', kind: 'network', detail: e?.message || String(e) })
      setParsing(false, e?.message)
    }
  }, [url, bypassing, manualCookies, manualUA, manualOpen, setParsing, setManga, toast])

  // ---- MangaDex Search ----
  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim()) return
    setSearching(true)
    setSearchError(null)
    setSearchResults([])

    try {
      const res = await fetch('/api/manga/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery.trim(), limit: 10 }),
      })
      const data = await res.json()

      if (!res.ok) {
        setSearchError(data?.error || 'Search failed')
        return
      }

      setSearchResults(data.results || [])
      if (!data.results?.length) {
        setSearchError('No results found. Try a different search term.')
      }
    } catch (e: any) {
      setSearchError(e?.message || 'Search failed')
    } finally {
      setSearching(false)
    }
  }, [searchQuery])

  // Select a search result → parse it
  const handleSelectResult = useCallback(async (result: MangaSearchResult) => {
    setUrl(result.url)
    setSearchMode('url')
    setParsing(true, null)
    setErrorPayload(null)
    setSearchResults([])

    try {
      const res = await fetch('/api/manga/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: result.url }),
      })
      const data = await res.json()
      if (!res.ok) {
        setErrorPayload(data)
        setParsing(false, data?.error || 'Parse failed')
        return
      }
      setManga(data)
      setParsing(false)
      toast({ title: 'Loaded from MangaDex', description: `${data.title} — ${data.chapters?.length ?? 0} chapters` })
    } catch (e: any) {
      setErrorPayload({ error: 'Network error', kind: 'network', detail: e?.message })
      setParsing(false, e?.message)
    }
  }, [setUrl, setParsing, setManga, toast])

  // Demo mode
  const handleDemo = useCallback(() => {
    const demo = getDemoManga()
    setUrl('https://demo.local/series/sample-series')
    setManga(demo)
    toast({ title: 'Demo loaded', description: `${demo.chapters.length} placeholder chapters` })
  }, [setUrl, setManga, toast])

  // ---- Render ----
  const isCf = errorPayload?.kind === 'cloudflare'
  const isBlocked = errorPayload?.kind === 'blocked'

  return (
    <div className="gradient-border-thin gradient-border relative flex flex-col rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/40 p-4 bg-gradient-to-r from-rose-50/30 via-pink-50/20 to-violet-50/10 dark:from-rose-950/10 dark:via-pink-950/5 dark:to-violet-950/5">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <Link2 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Manga URL</h3>
            <p className="text-[11px] text-muted-foreground">Parse a series page or search MangaDex</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {/* Bypass status indicator */}
          {hasSavedBypass && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1 rounded-full bg-emerald-50/80 dark:bg-emerald-950/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-200/50 dark:ring-emerald-800/40">
                    <motion.span
                      aria-hidden
                      animate={{ scale: [1, 1.4, 1], opacity: [1, 0.5, 1] }}
                      transition={{ duration: 2, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.3 }}
                      className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400"
                    />
                    <KeyRound className="h-2.5 w-2.5" />
                    Saved
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  <p>A saved cookie session exists for <span className="font-semibold">{currentDomain}</span></p>
                  <p className="text-muted-foreground">It will be auto-filled when parsing</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

          {/* Demo button with shimmer */}
          <MotionButton
            size="sm"
            variant="outline"
            className="shimmer-bg relative h-8 gap-1 text-xs border-amber-200 bg-amber-50/50 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-900/30 overflow-hidden"
            onClick={handleDemo}
            whileHover={buttonHover.whileHover}
            whileTap={buttonHover.whileTap}
          >
            <FlaskConical className="h-3.5 w-3.5" /> Demo
          </MotionButton>
        </div>
      </div>

      {/* Mode toggle: URL vs Search — with animated underline */}
      <div className="flex border-b border-border/30 bg-muted/20 relative">
        <button
          onClick={() => setSearchMode('url')}
          className={`relative flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold transition-all duration-200 ${
            searchMode === 'url'
              ? 'text-rose-700 dark:text-rose-400'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Link2 className="h-3.5 w-3.5 transition-transform duration-200 ${searchMode === 'url' ? 'scale-110' : ''}" />
          Paste URL
          {searchMode === 'url' && (
            <motion.div
              layoutId="mode-indicator"
              className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-rose-500 to-pink-500 dark:from-rose-400 dark:to-pink-400 rounded-full"
              transition={{ type: 'spring', stiffness: 350, damping: 30 }}
            />
          )}
        </button>
        <button
          onClick={() => setSearchMode('search')}
          className={`relative flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold transition-all duration-200 ${
            searchMode === 'search'
              ? 'text-rose-700 dark:text-rose-400'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
          Search MangaDex
          {searchMode === 'search' && (
            <motion.div
              layoutId="mode-indicator"
              className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-rose-500 to-pink-500 dark:from-rose-400 dark:to-pink-400 rounded-full"
              transition={{ type: 'spring', stiffness: 350, damping: 30 }}
            />
          )}
        </button>
      </div>

      {/* URL input mode */}
      <AnimatePresence mode="wait">
        {searchMode === 'url' && (
          <motion.div
            key="url-mode"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            className="p-4 space-y-3"
          >
            {/* URL input with animated border */}
            <div className="gradient-border-thin gradient-border relative rounded-xl border border-border/40 bg-gradient-to-r from-rose-50/20 via-background to-pink-50/10 dark:from-rose-950/5 dark:via-card dark:to-pink-950/5 p-1">
              <div className="relative">
                <Globe className="absolute left-3 top-1/2 h-4 w-4 text-muted-foreground/50" />
                <Input
                  data-action="url-input"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://your-manga-site.com/series/title"
                  className="h-10 pl-10 text-sm bg-background/80 dark:bg-background/60 focus-visible:bg-background transition-colors border-0 shadow-none"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && url.trim()) handleParse()
                  }}
                />
              </div>
            </div>

            {/* Parse button with live indicator */}
            <MotionButton
              data-action="parse"
              className={`relative w-full h-10 gap-2 bg-gradient-to-r from-rose-600 to-pink-600 dark:from-rose-500 dark:to-pink-500 text-white hover:from-rose-700 hover:to-pink-700 dark:hover:from-rose-600 dark:hover:to-pink-600 shadow-md shadow-rose-500/20 dark:shadow-rose-500/10 text-sm font-semibold overflow-hidden ${
                url.trim() && !parsing ? 'live-dot-rose' : ''
              }`}
              disabled={!url.trim() || parsing}
              onClick={handleParse}
              whileHover={buttonHover.whileHover}
              whileTap={buttonHover.whileTap}
            >
              {parsing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              {parsing ? 'Parsing…' : 'Parse'}
              {/* Pulsing dot when ready to parse */}
              {url.trim() && !parsing && (
                <motion.span
                  aria-hidden
                  animate={{ scale: [1, 1.3, 1], opacity: [1, 0.6, 1] }}
                  transition={{ duration: 1.6, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.2 }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-white/80"
                />
              )}
            </MotionButton>

            {/* Quick-try suggestions */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-muted-foreground">Try:</span>
              {[
                { label: 'MangaDex', url: 'https://mangadex.org/title/' },
                { label: 'Manga4Life', url: 'https://manga4life.com/manga/' },
                { label: 'Bato.to', url: 'https://bato.to/series/' },
              ].map((s) => (
                <motion.button
                  key={s.label}
                  onClick={() => setUrl(s.url)}
                  whileHover={{ y: -1, transition: { duration: 0.12 } }}
                  className="rounded-md bg-muted/50 px-2 py-1 text-[10px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  {s.label}
                </motion.button>
              ))}
              <button
                data-action="browse-sources"
                onClick={() => setRepoOpen(true)}
                className="ml-auto inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[10px] font-medium text-foreground hover:bg-muted transition-colors"
              >
                <Library className="h-3 w-3" />
                Browse sources
              </button>
            </div>

            {/* Manual cookie bypass — clean, simplified */}
            <Collapsible open={manualOpen} onOpenChange={setManualOpen}>
              <CollapsibleTrigger asChild>
                <button className="group flex w-full items-center gap-2 rounded-lg border border-amber-200/60 bg-amber-50/50 px-3 py-2 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-100/60 dark:border-amber-800/50 dark:bg-amber-950/20 dark:text-amber-400 dark:hover:bg-amber-900/30">
                  <KeyRound className="h-3.5 w-3.5" />
                  Manual cookie bypass
                  {savedBypasses.length > 0 && (
                    <span className="ml-1 rounded-full bg-amber-200/70 px-1.5 text-[9px] font-bold text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                      {savedBypasses.length}
                    </span>
                  )}
                  <span className="ml-auto flex items-center gap-1 text-[10px] font-normal text-muted-foreground">
                    {manualOpen ? 'Hide' : 'Show'}
                    {manualOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </span>
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2">
                <div className="rounded-xl border border-amber-200/50 bg-amber-50/30 p-3 dark:border-amber-800/40 dark:bg-amber-950/10">
                  {/* Two-column inputs with inline paste helpers */}
                  <div className="space-y-2.5">
                    {/* Cookies input */}
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <Label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                          <KeyRound className="h-3 w-3" />
                          Cookies
                        </Label>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={async () => {
                              try {
                                const text = await navigator.clipboard.readText()
                                if (text) {
                                  setManualCookies(text)
                                  toast({ title: 'Pasted cookies from clipboard' })
                                } else {
                                  toast({ title: 'Clipboard is empty', variant: 'destructive' })
                                }
                              } catch {
                                toast({ title: 'Clipboard not available', variant: 'destructive' })
                              }
                            }}
                            className="flex items-center gap-1 rounded-md bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 transition-colors hover:bg-background dark:text-amber-400"
                          >
                            <ClipboardPaste className="h-3 w-3" />
                            Paste
                          </button>
                          {manualCookies && (
                            <button
                              onClick={() => setManualCookies('')}
                              className="flex items-center gap-1 rounded-md bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-background hover:text-rose-600"
                            >
                              <X className="h-3 w-3" />
                              Clear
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

                    {/* User-Agent input */}
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <Label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                          <Fingerprint className="h-3 w-3" />
                          User-Agent
                        </Label>
                        <button
                          onClick={() => {
                            setManualUA(navigator.userAgent)
                            toast({ title: 'Filled User-Agent from your browser' })
                          }}
                          className="flex items-center gap-1 rounded-md bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 transition-colors hover:bg-background dark:text-amber-400"
                        >
                          <Fingerprint className="h-3 w-3" />
                          Use mine
                        </button>
                      </div>
                      <Input
                        value={manualUA}
                        onChange={(e) => setManualUA(e.target.value)}
                        placeholder="Auto-detected from your browser if empty"
                        className="h-8 font-mono text-[10px] bg-background"
                      />
                    </div>
                  </div>

                  {/* Quick saved sessions — compact pills, click to fill */}
                  {savedBypasses.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          Saved ({savedBypasses.length})
                        </span>
                        <span className="text-[10px] text-muted-foreground">Click to fill</span>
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
                                      toast({ title: 'Auto-filled', description: `Loaded saved session for ${domain}` })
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
                                        toast({ title: `Deleted ${domain}` })
                                      }}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.stopPropagation()
                                          deleteBypassCookies(domain)
                                          setSavedBypasses(getAllSavedBypasses())
                                        }
                                      }}
                                      className="ml-0.5 grid h-3.5 w-3.5 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-rose-100 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-950/50"
                                      aria-label={`Delete ${domain}`}
                                    >
                                      <X className="h-2.5 w-2.5" />
                                    </span>
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent className="text-xs">
                                  <p className="font-semibold">{domain}</p>
                                  <p className="text-muted-foreground">
                                    Saved {new Date(entry.savedAt).toLocaleDateString()}
                                  </p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Collapsible how-to — hidden by default, opens on demand */}
                  <Collapsible>
                    <CollapsibleTrigger asChild>
                      <button className="mt-3 flex w-full items-center gap-1 text-[10px] font-medium text-amber-700/80 underline-offset-2 hover:underline dark:text-amber-400/80">
                        <Info className="h-3 w-3" />
                        How do I get my cookies?
                        <ChevronDown className="ml-auto h-3 w-3" />
                      </button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="mt-2">
                      <ol className="space-y-1 rounded-lg bg-background/50 p-2.5 text-[10px] leading-relaxed text-muted-foreground">
                        <li className="flex gap-1.5">
                          <span className="font-bold text-amber-600 dark:text-amber-400">1.</span>
                          <span>Open the manga URL in your browser</span>
                        </li>
                        <li className="flex gap-1.5">
                          <span className="font-bold text-amber-600 dark:text-amber-400">2.</span>
                          <span>Solve the Cloudflare challenge if prompted</span>
                        </li>
                        <li className="flex gap-1.5">
                          <span className="font-bold text-amber-600 dark:text-amber-400">3.</span>
                          <span>
                            Open DevTools → <code className="rounded bg-muted px-1 font-mono text-[9px]">Application</code> →{' '}
                            <code className="rounded bg-muted px-1 font-mono text-[9px]">Cookies</code> → copy all
                          </span>
                        </li>
                        <li className="flex gap-1.5">
                          <span className="font-bold text-amber-600 dark:text-amber-400">4.</span>
                          <span>
                            Run <code className="rounded bg-muted px-1 font-mono text-[9px]">navigator.userAgent</code> in
                            console (or click "Use mine")
                          </span>
                        </li>
                      </ol>
                    </CollapsibleContent>
                  </Collapsible>
                </div>
              </CollapsibleContent>
            </Collapsible>

            {/* Error display */}
            <AnimatePresence>
              {(isCf || isBlocked || errorPayload?.kind === 'http_error' || errorPayload?.kind === 'network' || errorPayload?.kind === 'manual_failed') && (
                <motion.div
                  key="error-panel"
                  initial={slideInTop.hidden}
                  animate={slideInTop.visible}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className={`rounded-xl p-4 ${
                    isCf
                      ? 'bg-gradient-to-r from-amber-50/60 to-amber-50/30 dark:from-amber-950/30 dark:to-amber-950/15 border border-amber-200/60 dark:border-amber-800/40'
                      : isBlocked
                        ? 'bg-gradient-to-r from-rose-50/60 to-rose-50/30 dark:from-rose-950/30 dark:to-rose-950/15 border border-rose-200/60 dark:border-rose-800/40'
                        : 'bg-rose-50/40 dark:bg-rose-950/20 border border-rose-200/40 dark:border-rose-800/30'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <ShieldAlert className={`h-5 w-5 shrink-0 ${isCf ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'}`} />
                    <div className="min-w-0 space-y-1.5">
                      <p className="text-xs font-bold text-foreground">
                        {isCf ? 'Cloudflare-protected site' : isBlocked ? 'Request blocked' : errorPayload?.error || 'Error'}
                      </p>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                        {errorPayload?.detail || errorPayload?.hint || 'An error occurred while parsing this URL.'}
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
                            <Sparkles className="h-3 w-3" /> Retry with browser bypass
                          </MotionButton>
                          <MotionButton
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 text-[11px] border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
                            onClick={() => setManualOpen(true)}
                            whileHover={buttonHover.whileHover}
                            whileTap={buttonHover.whileTap}
                          >
                            <KeyRound className="h-3 w-3" /> Manual cookie bypass
                          </MotionButton>
                          <MotionButton
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 text-[11px]"
                            onClick={handleDemo}
                            whileHover={buttonHover.whileHover}
                            whileTap={buttonHover.whileTap}
                          >
                            <FlaskConical className="h-3 w-3" /> Try Demo Mode
                          </MotionButton>
                        </div>
                      )}

                      {errorPayload?.hint && !isCf && (
                        <div className="mt-2 flex items-center gap-1.5 rounded-md bg-background/50 p-2">
                          <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                          <p className="text-[11px] text-muted-foreground">{errorPayload.hint}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Search mode */}
        {searchMode === 'search' && (
          <motion.div
            key="search-mode"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            className="p-4 space-y-3"
          >
            <div className="gradient-border-thin gradient-border relative rounded-xl border border-border/40 bg-gradient-to-r from-violet-50/20 via-background to-pink-50/10 dark:from-violet-950/5 dark:via-card dark:to-pink-950/5 p-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 text-muted-foreground/50" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search manga by title…"
                  className="h-10 pl-10 text-sm bg-background/80 dark:bg-background/60 focus-visible:bg-background transition-colors border-0 shadow-none"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) handleSearch()
                  }}
                />
                {searchQuery && (
                  <button
                    onClick={() => { setSearchQuery(''); setSearchResults([]); setSearchError(null) }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 grid place-items-center rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <MotionButton
              className="w-full h-10 gap-2 bg-gradient-to-r from-violet-600 to-pink-600 dark:from-violet-500 dark:to-pink-500 text-white hover:from-violet-700 hover:to-pink-700 dark:hover:from-violet-600 dark:hover:to-pink-600 shadow-md shadow-violet-500/20 dark:shadow-violet-500/10 text-sm font-semibold"
              disabled={!searchQuery.trim() || searching}
              onClick={handleSearch}
              whileHover={buttonHover.whileHover}
              whileTap={buttonHover.whileTap}
            >
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              {searching ? 'Searching…' : 'Search MangaDex'}
            </MotionButton>

            {/* Search error */}
            {searchError && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-lg bg-gradient-to-r from-rose-50/50 to-rose-50/30 dark:from-rose-950/20 dark:to-rose-950/10 p-3 border border-rose-200/40 dark:border-rose-800/30"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                  <span className="text-xs text-rose-700 dark:text-rose-300">{searchError}</span>
                </div>
              </motion.div>
            )}

            {/* Search results — enhanced with hover lift, better cover, staggered tags */}
            {searchResults.length > 0 && (
              <motion.div
                variants={staggerContainer(0.05, 0.02)}
                initial="hidden"
                animate="visible"
                className="space-y-2.5 max-h-[28rem] overflow-y-auto custom-scrollbar"
              >
                {searchResults.map((r, idx) => {
                  const sb = statusBadge(r.status)
                  return (
                    <motion.div
                      key={r.id}
                      variants={fadeUp}
                      whileHover={{
                        y: -3,
                        scale: 1.02,
                        transition: { duration: 0.2, ease: EASE_OUT },
                      }}
                      className="hover-lift group flex gap-3 rounded-xl border border-border/40 bg-card p-3 cursor-pointer transition-all hover:border-rose-300/50 dark:hover:border-rose-700/50 hover:bg-gradient-to-r hover:from-rose-50/30 hover:to-pink-50/20 dark:hover:from-rose-950/20 dark:hover:to-pink-950/10 hover:shadow-lg hover:shadow-rose-500/5 dark:hover:shadow-rose-500/3"
                      onClick={() => handleSelectResult(r)}
                    >
                      {/* Cover thumbnail with aspect-ratio & rounded corners */}
                      <div className="h-[5.5rem] w-[4rem] shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-violet-100 to-pink-100 dark:from-violet-950/30 dark:to-pink-950/30 shadow-sm group-hover:shadow-md transition-shadow">
                        {r.coverUrl ? (
                          <img
                            src={r.coverUrl}
                            alt={r.title}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-muted-foreground">
                            <ImageOff className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h4 className="truncate text-sm font-bold text-foreground group-hover:text-rose-700 dark:group-hover:text-rose-400 transition-colors">
                            {r.title}
                          </h4>
                          {/* Status badge */}
                          {r.status && (
                            <Badge variant="outline" className={`text-[9px] px-1.5 py-0 ${sb.cls}`}>
                              {sb.text}
                            </Badge>
                          )}
                        </div>
                        {r.description && (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground leading-relaxed">
                            {r.description}
                          </p>
                        )}
                        {/* Tags with stagger + popularity indicator */}
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          {r.tags.slice(0, 5).map((tag, ti) => (
                            <motion.span
                              key={tag}
                              initial={{ opacity: 0, scale: 0.85 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: 0.03 * ti + 0.15, duration: 0.2, ease: EASE_OUT }}
                              className="inline-flex items-center gap-0.5 rounded-md bg-muted/50 px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground ring-1 ring-border/30 hover:bg-muted/70 transition-colors"
                            >
                              <Tag className="h-2 w-2 opacity-60" />{tag}
                            </motion.span>
                          ))}
                          {/* Popularity indicator: year + status badge combo */}
                          <div className="flex items-center gap-1 ml-auto">
                            {r.year && (
                              <motion.span
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.2, duration: 0.25 }}
                                className="flex items-center gap-0.5 rounded-md bg-violet-50/60 dark:bg-violet-950/30 px-1.5 py-0.5 text-[9px] font-semibold text-violet-700 dark:text-violet-400 ring-1 ring-violet-200/40 dark:ring-violet-800/30"
                              >
                                <Calendar className="h-2.5 w-2.5" /> {r.year}
                              </motion.span>
                            )}
                            {r.lastChapter && r.lastChapter !== '?' && (
                              <motion.span
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.25, duration: 0.25 }}
                                className="flex items-center gap-0.5 rounded-md bg-muted/50 px-1.5 py-0.5 text-[9px] text-muted-foreground ring-1 ring-border/30"
                              >
                                <BookOpen className="h-2.5 w-2.5 opacity-60" /> Ch {r.lastChapter}
                              </motion.span>
                            )}
                          </div>
                        </div>
                      </div>
                      {/* Action arrow */}
                      <motion.div
                        className="shrink-0 self-center"
                        initial={{ opacity: 0, scale: 0.8 }}
                        whileHover={{ scale: 1.1 }}
                      >
                        <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity duration-200 shadow-sm">
                          <Command className="h-4 w-4" />
                        </div>
                      </motion.div>
                    </motion.div>
                  )
                })}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings tabs with enhanced visual hierarchy */}
      <div className="border-t border-border/40">
        <Tabs value={settingsTab} onValueChange={setSettingsTab}>
          <TabsList className="h-9 w-full justify-start rounded-none border-b border-border/30 bg-gradient-to-r from-muted/30 to-muted/20 px-2">
            <TabsTrigger value="quality" className="h-7 text-[11px] data-[state=active]:bg-card data-[state=active]:text-rose-700 dark:data-[state=active]:text-rose-400 data-[state=active]:shadow-sm">
              Quality
            </TabsTrigger>
            <TabsTrigger value="concurrency" className="h-7 text-[11px] data-[state=active]:bg-card data-[state=active]:text-amber-700 dark:data-[state=active]:text-amber-400 data-[state=active]:shadow-sm">
              Speed
            </TabsTrigger>
            <TabsTrigger value="format" className="h-7 text-[11px] data-[state=active]:bg-card data-[state=active]:text-rose-700 dark:data-[state=active]:text-rose-400 data-[state=active]:shadow-sm">
              Format
            </TabsTrigger>
            <TabsTrigger value="metadata" className="h-7 text-[11px] data-[state=active]:bg-card data-[state=active]:text-rose-700 dark:data-[state=active]:text-rose-400 data-[state=active]:shadow-sm">
              Metadata
            </TabsTrigger>
          </TabsList>

          {/* Quality tab — with gradient bg + visual quality indicator */}
          <TabsContent value="quality" className="p-3 pt-2 space-y-3 bg-gradient-to-r from-rose-50/10 to-pink-50/5 dark:from-rose-950/5 dark:to-pink-950/3">
            {/* Visual quality indicator */}
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Image Quality</span>
              <div className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${qualityColor(settings.quality)}`}>
                <Eye className="h-2.5 w-2.5" />
                {qualityLabel(settings.quality)} · q{settings.quality}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {PRESETS.map((p) => (
                <motion.button
                  key={p.label}
                  onClick={() => setSettings({ quality: p.value })}
                  whileHover={{ y: -1, transition: { duration: 0.12 } }}
                  whileTap={{ scale: 0.97, transition: { duration: 0.08 } }}
                  className={`flex-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-all ${
                    settings.quality === p.value
                      ? `bg-gradient-to-r ${p.color} text-white shadow-sm shadow-rose-500/20`
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <div>{p.label}</div>
                  <div className="text-[9px] opacity-70">{p.hint}</div>
                </motion.button>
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

          {/* Concurrency tab — with gradient bg */}
          <TabsContent value="concurrency" className="p-3 pt-2 space-y-3 bg-gradient-to-r from-amber-50/10 to-orange-50/5 dark:from-amber-950/5 dark:to-orange-950/3">
            {/* Speed indicator */}
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Download Speed</span>
              <div className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                <Zap className="h-2.5 w-2.5" />
                {settings.workers <= 16 ? 'Slow' : settings.workers <= 64 ? 'Normal' : settings.workers <= 128 ? 'Fast' : 'Max'} · {settings.workers}w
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
                  <div>{p.label}</div>
                  <div className="text-[9px] opacity-70">{p.value} workers</div>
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
                {settings.workers} workers
              </Badge>
            </div>
          </TabsContent>

          {/* Format tab — with gradient bg + prominent format icons */}
          <TabsContent value="format" className="p-3 pt-2 space-y-3 bg-gradient-to-r from-violet-50/10 to-pink-50/5 dark:from-violet-950/5 dark:to-pink-950/3">
            {/* Format indicator */}
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Output Format</span>
              <div className="inline-flex items-center gap-1 rounded-full bg-violet-50 dark:bg-violet-950/50 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-800">
                {settings.format === 'pdf' && <BookOpen className="h-2.5 w-2.5" />}
                {settings.format === 'cbz' && <FileArchive className="h-2.5 w-2.5" />}
                {settings.format === 'zip' && <Globe className="h-2.5 w-2.5" />}
                {settings.format.toUpperCase()}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'pdf', label: 'PDF', desc: 'Portable document', Icon: BookOpen },
                { value: 'cbz', label: 'CBZ', desc: 'Comic archive', Icon: FileArchive },
                { value: 'zip', label: 'ZIP', desc: 'Standard archive', Icon: Globe },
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
                  <div className="text-[9px] opacity-70">{f.desc}</div>
                </motion.button>
              ))}
            </div>
            {/* Batch ZIP toggle */}
            <div className="flex items-center justify-between rounded-lg bg-gradient-to-r from-violet-50/30 to-pink-50/20 dark:from-violet-950/15 dark:to-pink-950/10 p-3 ring-1 ring-border/30">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <div>
                  <div className="text-xs font-semibold text-foreground">Pack all chapters as single ZIP</div>
                  <div className="text-[10px] text-muted-foreground">Bundle all selected chapters into one ZIP archive</div>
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

          {/* PDF Metadata tab — with gradient bg */}
          <TabsContent value="metadata" className="p-3 pt-2 space-y-3 bg-gradient-to-r from-rose-50/10 to-pink-50/5 dark:from-rose-950/5 dark:to-pink-950/3">
            <div className="rounded-lg bg-gradient-to-r from-rose-50/30 to-pink-50/20 dark:from-rose-950/10 dark:to-pink-950/5 p-3 border border-border/30">
              <div className="flex items-center gap-1.5 mb-2">
                <Info className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  PDF metadata is embedded in the output file
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Set title, author, and subject metadata for your PDF files. These appear in PDF reader properties.
              </p>
            </div>
            <div className="space-y-2">
              <div className="space-y-1">
                <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Title</Label>
                <Input
                  value={settings.pdfMetadata?.title || ''}
                  onChange={(e) => setSettings({
                    pdfMetadata: { ...settings.pdfMetadata, title: e.target.value },
                  })}
                  placeholder="Auto-filled from manga title"
                  className="h-8 text-xs bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Author</Label>
                <Input
                  value={settings.pdfMetadata?.author || ''}
                  onChange={(e) => setSettings({
                    pdfMetadata: { ...settings.pdfMetadata, author: e.target.value },
                  })}
                  placeholder="Unknown Author"
                  className="h-8 text-xs bg-background"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Subject</Label>
                <Input
                  value={settings.pdfMetadata?.subject || ''}
                  onChange={(e) => setSettings({
                    pdfMetadata: { ...settings.pdfMetadata, subject: e.target.value },
                  })}
                  placeholder="Manga chapter download"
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
          Use a <span className="font-semibold text-foreground">series page</span> URL (not a single chapter). The parser detects chapters from the listing page.
          MangaDex URLs are automatically detected and parsed via the public API.
        </p>
      </div>

      {/* Repo browser dialog — lets the user browse extension repos and pick a source */}
      <RepoBrowserDialog
        open={repoOpen}
        onClose={() => setRepoOpen(false)}
        onSelectSource={(baseUrl, sourceName) => {
          setUrl(baseUrl)
          toast({
            title: `Loaded ${sourceName}`,
            description: 'Paste a series URL from this site to parse',
          })
        }}
      />
    </div>
  )
}
