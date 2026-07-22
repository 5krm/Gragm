'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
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
import { slideInTop, fadeIn, buttonHover, fadeUp, staggerContainer } from '@/lib/motion'
import type { MangaInfo, MangaSearchResult } from '@shared/types'
import { getDemoManga } from '@shared/demoData'
import {
  saveBypassCookies,
  autoFillFromSaved,
  getAllSavedBypasses,
  deleteBypassCookies,
} from '@/lib/cookieJar'
import { Clock, Trash2 } from 'lucide-react'

// Motion-enabled shadcn Button
const MotionButton = motion.create(Button)

const PRESETS = [
  { label: 'Low', value: 40, hint: 'Smallest files' },
  { label: 'Medium', value: 60, hint: 'Balanced' },
  { label: 'High', value: 80, hint: 'Default' },
  { label: 'Max', value: 100, hint: 'Best quality' },
]

const WORKER_PRESETS = [
  { label: 'Slow', value: 16 },
  { label: 'Normal', value: 64 },
  { label: 'Fast', value: 128 },
  { label: 'Max', value: 200 },
]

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

  // Error state for local rendering
  const [errorPayload, setErrorPayload] = useState<any>(null)
  const [bypassing, setBypassing] = useState(false)
  const [bypassStage, setBypassStage] = useState<string | null>(null)

  // Settings tab
  const [settingsTab, setSettingsTab] = useState('quality')

  // Load saved bypasses on mount
  useEffect(() => {
    setSavedBypasses(getAllSavedBypasses())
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
    <div className="flex flex-col rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/40 p-4 bg-gradient-to-r from-rose-50/30 to-pink-50/20 dark:from-rose-950/10 dark:to-pink-950/5">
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
          <MotionButton
            size="sm"
            variant="outline"
            className="h-8 gap-1 text-xs border-amber-200 bg-amber-50/50 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-900/30"
            onClick={handleDemo}
            whileHover={buttonHover.whileHover}
            whileTap={buttonHover.whileTap}
          >
            <FlaskConical className="h-3.5 w-3.5" /> Demo
          </MotionButton>
        </div>
      </div>

      {/* Mode toggle: URL vs Search */}
      <div className="flex border-b border-border/30 bg-muted/20">
        <button
          onClick={() => setSearchMode('url')}
          className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold transition-colors ${
            searchMode === 'url'
              ? 'text-rose-700 dark:text-rose-400 bg-card border-b-2 border-rose-500'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Link2 className="h-3.5 w-3.5" /> Paste URL
        </button>
        <button
          onClick={() => setSearchMode('search')}
          className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold transition-colors ${
            searchMode === 'search'
              ? 'text-rose-700 dark:text-rose-400 bg-card border-b-2 border-rose-500'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Search className="h-3.5 w-3.5" /> Search MangaDex
        </button>
      </div>

      {/* URL input mode */}
      <AnimatePresence mode="wait">
        {searchMode === 'url' && (
          <motion.div
            key="url-mode"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="p-4 space-y-3"
          >
            {/* URL input */}
            <div className="relative">
              <Globe className="absolute left-3 top-1/2 h-4 w-4 text-muted-foreground/50" />
              <Input
                data-action="url-input"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://your-manga-site.com/series/title"
                className="h-10 pl-10 text-sm bg-gradient-to-r from-rose-50/20 to-pink-50/10 dark:from-rose-950/10 dark:to-pink-950/5 focus-visible:bg-background transition-colors border-border/60"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && url.trim()) handleParse()
                }}
              />
            </div>

            {/* Parse button */}
            <MotionButton
              data-action="parse"
              className="w-full h-10 gap-2 bg-gradient-to-r from-rose-600 to-pink-600 dark:from-rose-500 dark:to-pink-500 text-white hover:from-rose-700 hover:to-pink-700 dark:hover:from-rose-600 dark:hover:to-pink-600 shadow-md shadow-rose-500/20 dark:shadow-rose-500/10 text-sm font-semibold"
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
            </MotionButton>

            {/* Quick-try suggestions */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-muted-foreground">Try:</span>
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
            </div>

            {/* Manual cookie bypass */}
            <Collapsible open={manualOpen} onOpenChange={setManualOpen}>
              <CollapsibleTrigger asChild>
                <button className="flex w-full items-center gap-1.5 rounded-lg bg-amber-50/50 dark:bg-amber-950/20 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-100/60 dark:hover:bg-amber-900/30 transition-colors">
                  <KeyRound className="h-3.5 w-3.5" />
                  Manual cookie bypass
                  {manualOpen ? <ChevronUp className="h-3 w-3 ml-auto" /> : <ChevronDown className="h-3 w-3 ml-auto" />}
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2 space-y-2">
                <div className="rounded-xl bg-amber-50/30 dark:bg-amber-950/10 p-3 border border-amber-200/40 dark:border-amber-800/40">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Info className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      How to get your cookies
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    1. Open the manga URL in your browser<br />
                    2. Solve the Cloudflare challenge if prompted<br />
                    3. DevTools → Application → Cookies → copy all cookies<br />
                    4. Console → run <code className="rounded bg-muted px-1 font-mono text-[10px]">navigator.userAgent</code>
                  </p>
                </div>

                <Textarea
                  value={manualCookies}
                  onChange={(e) => setManualCookies(e.target.value)}
                  placeholder="Paste cookies: name1=value1; name2=value2"
                  className="h-20 text-xs bg-background"
                />
                <Input
                  value={manualUA}
                  onChange={(e) => setManualUA(e.target.value)}
                  placeholder="Paste your User-Agent string"
                  className="h-9 text-xs bg-background"
                />

                {/* Saved sessions */}
                {savedBypasses.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Saved sessions</span>
                    {savedBypasses.map(({ domain, entry }) => (
                      <div key={domain} className="flex items-center gap-2 rounded-md bg-muted/30 px-2 py-1.5">
                        <Clock className="h-3 w-3 text-muted-foreground" />
                        <span className="text-[11px] font-medium text-foreground">{domain}</span>
                        <span className="text-[10px] text-muted-foreground">{new Date(entry.savedAt).toLocaleDateString()}</span>
                        <button
                          onClick={() => {
                            setManualCookies(entry.cookies)
                            setManualUA(entry.userAgent)
                            toast({ title: 'Auto-filled', description: `Loaded saved session for ${domain}` })
                          }}
                          className="text-[10px] text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          Fill
                        </button>
                        <button
                          onClick={() => {
                            deleteBypassCookies(domain)
                            setSavedBypasses(getAllSavedBypasses())
                          }}
                          className="ml-auto text-[10px] text-muted-foreground hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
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
                      ? 'bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40'
                      : isBlocked
                        ? 'bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-800/40'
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
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="p-4 space-y-3"
          >
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 text-muted-foreground/50" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search manga by title…"
                className="h-10 pl-10 text-sm bg-gradient-to-r from-violet-50/20 to-pink-50/10 dark:from-violet-950/10 dark:to-pink-950/5 focus-visible:bg-background transition-colors border-border/60"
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
              <div className="rounded-lg bg-rose-50/50 dark:bg-rose-950/20 p-3 border border-rose-200/40 dark:border-rose-800/30">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                  <span className="text-xs text-rose-700 dark:text-rose-300">{searchError}</span>
                </div>
              </div>
            )}

            {/* Search results */}
            {searchResults.length > 0 && (
              <motion.div
                variants={staggerContainer(0.04, 0.02)}
                initial="hidden"
                animate="visible"
                className="space-y-2 max-h-[28rem] overflow-y-auto custom-scrollbar"
              >
                {searchResults.map((r) => (
                  <motion.div
                    key={r.id}
                    variants={fadeUp}
                    whileHover={{ y: -2, transition: { duration: 0.18 } }}
                    className="group flex gap-3 rounded-xl border border-border/40 bg-card p-3 cursor-pointer transition-all hover:border-rose-300/50 dark:hover:border-rose-700/50 hover:bg-gradient-to-r hover:from-rose-50/30 hover:to-pink-50/20 dark:hover:from-rose-950/20 dark:hover:to-pink-950/10"
                    onClick={() => handleSelectResult(r)}
                  >
                    {/* Cover thumbnail */}
                    <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-violet-100 to-pink-100 dark:from-violet-950/30 dark:to-pink-950/30">
                      {r.coverUrl ? (
                        <img
                          src={r.coverUrl}
                          alt={r.title}
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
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
                        {r.status === 'completed' && (
                          <Badge variant="outline" className="border-emerald-200 text-[9px] text-emerald-600 dark:border-emerald-800 dark:text-emerald-400">Completed</Badge>
                        )}
                        {r.status === 'ongoing' && (
                          <Badge variant="outline" className="border-amber-200 text-[9px] text-amber-600 dark:border-amber-800 dark:text-amber-400">Ongoing</Badge>
                        )}
                      </div>
                      {r.description && (
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground leading-relaxed">
                          {r.description}
                        </p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {r.tags.map((tag) => (
                          <Badge key={tag} variant="outline" className="text-[9px] border-border/60 text-muted-foreground">
                            <Tag className="h-2 w-2 mr-0.5" />{tag}
                          </Badge>
                        ))}
                        {r.year && (
                          <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                            <Calendar className="h-2.5 w-2.5" /> {r.year}
                          </span>
                        )}
                        {r.lastChapter && r.lastChapter !== '?' && (
                          <span className="text-[10px] text-muted-foreground">· Ch {r.lastChapter}</span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 self-center opacity-0 transition-opacity group-hover:opacity-100">
                      <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400">
                        <Command className="h-4 w-4" />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings tabs */}
      <div className="border-t border-border/40">
        <Tabs value={settingsTab} onValueChange={setSettingsTab}>
          <TabsList className="h-9 w-full justify-start rounded-none border-b border-border/30 bg-muted/20 px-2">
            <TabsTrigger value="quality" className="h-7 text-[11px] data-[state=active]:bg-card data-[state=active]:text-rose-700 dark:data-[state=active]:text-rose-400">
              Quality
            </TabsTrigger>
            <TabsTrigger value="concurrency" className="h-7 text-[11px] data-[state=active]:bg-card data-[state=active]:text-rose-700 dark:data-[state=active]:text-rose-400">
              Speed
            </TabsTrigger>
            <TabsTrigger value="format" className="h-7 text-[11px] data-[state=active]:bg-card data-[state=active]:text-rose-700 dark:data-[state=active]:text-rose-400">
              Format
            </TabsTrigger>
            <TabsTrigger value="metadata" className="h-7 text-[11px] data-[state=active]:bg-card data-[state=active]:text-rose-700 dark:data-[state=active]:text-rose-400">
              Metadata
            </TabsTrigger>
          </TabsList>

          {/* Quality tab */}
          <TabsContent value="quality" className="p-3 pt-2 space-y-3">
            <div className="flex items-center gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => setSettings({ quality: p.value })}
                  className={`flex-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-all ${
                    settings.quality === p.value
                      ? 'bg-gradient-to-r from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600 text-white shadow-sm shadow-rose-500/20'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <div>{p.label}</div>
                  <div className="text-[9px] opacity-70">{p.hint}</div>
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
              <Badge variant="outline" className="border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 font-mono tabular-nums">
                q{settings.quality}
              </Badge>
            </div>
          </TabsContent>

          {/* Concurrency tab */}
          <TabsContent value="concurrency" className="p-3 pt-2 space-y-3">
            <div className="flex items-center gap-2">
              {WORKER_PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => setSettings({ workers: p.value })}
                  className={`flex-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-all ${
                    settings.workers === p.value
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-600 dark:to-orange-600 text-white shadow-sm shadow-amber-500/20'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <div>{p.label}</div>
                  <div className="text-[9px] opacity-70">{p.value} workers</div>
                </button>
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

          {/* Format tab */}
          <TabsContent value="format" className="p-3 pt-2 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'pdf', label: 'PDF', desc: 'Portable document', icon: '📄' },
                { value: 'cbz', label: 'CBZ', desc: 'Comic archive', icon: '📦' },
                { value: 'zip', label: 'ZIP', desc: 'Standard archive', icon: '🗂️' },
              ].map((f) => (
                <button
                  key={f.value}
                  onClick={() => setSettings({ format: f.value as any })}
                  className={`rounded-xl px-3 py-3 text-center transition-all ${
                    settings.format === f.value
                      ? 'bg-gradient-to-r from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600 text-white shadow-sm shadow-rose-500/20 ring-2 ring-rose-500/30'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <div className="text-lg">{f.icon}</div>
                  <div className="text-xs font-bold">{f.label}</div>
                  <div className="text-[9px] opacity-70">{f.desc}</div>
                </button>
              ))}
            </div>
            {/* Batch ZIP toggle */}
            <div className="flex items-center justify-between rounded-lg bg-muted/30 p-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <div>
                  <div className="text-xs font-semibold text-foreground">Pack all chapters as single ZIP</div>
                  <div className="text-[10px] text-muted-foreground">Bundle all selected chapters into one ZIP archive</div>
                </div>
              </div>
              <button
                onClick={() => setSettings({ batchZip: !settings.batchZip })}
                className={`h-6 w-11 rounded-full transition-colors ${
                  settings.batchZip
                    ? 'bg-gradient-to-r from-violet-500 to-pink-500'
                    : 'bg-muted'
                }`}
              >
                <div className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  settings.batchZip ? 'translate-x-5' : 'translate-x-0.5'
                }`} />
              </button>
            </div>
          </TabsContent>

          {/* PDF Metadata tab */}
          <TabsContent value="metadata" className="p-3 pt-2 space-y-3">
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
      <div className="border-t border-border/30 bg-muted/20 px-4 py-2.5">
        <p className="text-[10px] text-muted-foreground leading-relaxed">
          Use a <span className="font-semibold text-foreground">series page</span> URL (not a single chapter). The parser detects chapters from the listing page.
          MangaDex URLs are automatically detected and parsed via the public API.
        </p>
      </div>
    </div>
  )
}
