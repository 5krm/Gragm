'use client'

import { useState, useEffect } from 'react'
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
import { motion } from 'framer-motion'
import { slideInTop, fadeIn, buttonHover } from '@/lib/motion'
import type { MangaInfo } from '@shared/types'
import { getDemoManga } from '@shared/demoData'
import {
  saveBypassCookies,
  autoFillFromSaved,
  getAllSavedBypasses,
  deleteBypassCookies,
} from '@/lib/cookieJar'
import { Clock, Trash2 } from 'lucide-react'

// Motion-enabled shadcn Button — keeps all Button styling, adds whileHover/whileTap.
const MotionButton = motion.create(Button)

const PRESETS = [
  { label: 'Low', value: 40, hint: 'Smallest files' },
  { label: 'Medium', value: 60, hint: 'Balanced' },
  { label: 'High', value: 80, hint: 'Crisp text' },
  { label: 'Max', value: 95, hint: 'Archive quality' },
]

// Hints shown under the URL bar. These are layout patterns, not endorsements.
const EXAMPLES = [
  'https://mangadex.org/title/...',
  'https://manga4life.com/manga/...',
  'https://bato.to/series/...',
]

export function ParseCard() {
  const { toast } = useToast()
  const {
    url,
    setUrl,
    manga,
    parsing,
    bypassing,
    bypassStage,
    parseError,
    setManga,
    setParsing,
    setBypassing,
    settings,
    setSettings,
  } = useSession()
  const [errorPayload, setErrorPayload] = useState<ErrorPayload | null>(null)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualCookies, setManualCookies] = useState('')
  const [manualUA, setManualUA] = useState('')
  const [savedSessions, setSavedSessions] = useState(getAllSavedBypasses())

  // Auto-fill cookies + UA from saved session when URL changes
  useEffect(() => {
    if (!url.trim()) return
    const saved = autoFillFromSaved(url)
    if (saved) {
      setManualCookies(saved.cookies)
      setManualUA(saved.userAgent)
    }
  }, [url])

  // Refresh saved sessions list periodically
  useEffect(() => {
    const interval = setInterval(() => setSavedSessions(getAllSavedBypasses()), 5000)
    return () => clearInterval(interval)
  }, [])

  const runParse = async (
    target: string,
    opts: { forceBrowser?: boolean; manualCookies?: string; manualUserAgent?: string } = {},
  ) => {
    setParsing(true, null)
    setErrorPayload(null)
    if (opts.forceBrowser) setBypassing(true, 'Launching headless browser…')
    try {
      const res = await fetch('/api/manga/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: target,
          forceBrowser: opts.forceBrowser,
          manualCookies: opts.manualCookies,
          manualUserAgent: opts.manualUserAgent,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new ParseError(data)
      setErrorPayload(null)
      setManga(data)
      // Save the bypass cookies + UA to localStorage for future auto-fill
      if (data.bypassUsed && opts.manualCookies) {
        saveBypassCookies(target, opts.manualCookies, opts.manualUserAgent || '')
        setSavedSessions(getAllSavedBypasses())
      }
      const methodLabel =
        data.bypassMethod === 'manual_cf_clearance'
          ? 'manual cf_clearance'
          : data.bypassMethod === 'manual_cookies'
            ? 'manual cookies'
            : data.bypassMethod === 'browser_auto'
              ? 'browser bypass'
              : 'plain HTTP'
      toast({
        title: data.bypassUsed ? `Manga loaded (${methodLabel})` : 'Manga loaded',
        description: `${data.title} — ${data.chapters.length} chapter(s)`,
      })
      if (data.warning) {
        toast({ title: 'Heads up', description: data.warning, variant: 'destructive' })
      }
    } catch (e: unknown) {
      if (e instanceof ParseError) {
        setParsing(false, e.userMessage)
        setErrorPayload(e.payload)
      } else {
        setParsing(false, (e as Error)?.message || 'Failed to parse')
        setErrorPayload(null)
      }
      toast({
        title: 'Could not parse manga',
        description: e instanceof ParseError ? e.userMessage : (e as Error)?.message,
        variant: 'destructive',
      })
    } finally {
      setParsing(false)
      setBypassing(false, null)
    }
  }

  const onParse = () => {
    const target = url.trim()
    if (!target) return
    runParse(target, {})
  }

  const onRetryWithBrowser = () => {
    const target = url.trim()
    if (!target) return
    runParse(target, { forceBrowser: true })
  }

  const onManualBypass = () => {
    const target = url.trim()
    if (!target) return
    if (!manualCookies.trim()) {
      toast({
        title: 'Paste your cookies first',
        description: 'Copy the cookies from your browser (DevTools → Application → Cookies).',
        variant: 'destructive',
      })
      return
    }
    runParse(target, {
      manualCookies: manualCookies.trim(),
      manualUserAgent: manualUA.trim(),
    })
  }

  const onPasteFromClipboard = async (which: 'cookies' | 'ua') => {
    try {
      const text = await navigator.clipboard.readText()
      if (which === 'cookies') setManualCookies(text)
      else setManualUA(text)
      toast({ title: 'Pasted', description: `Clipboard content added to ${which === 'cookies' ? 'cookies' : 'User-Agent'} field.` })
    } catch {
      toast({
        title: 'Clipboard not available',
        description: 'Your browser blocked clipboard access. Paste manually with Ctrl+V.',
        variant: 'destructive',
      })
    }
  }

  const onLoadDemo = () => {
    const demo = getDemoManga()
    setUrl('')
    setErrorPayload(null)
    setManga(demo)
    setParsing(false, null)
    toast({
      title: 'Demo manga loaded',
      description: `${demo.title} — ${demo.chapters.length} chapters. Hit Download to try the full flow.`,
    })
  }

  // Rich error payload for Cloudflare / blocked / http responses.
  const cfInfo = errorPayload

  return (
    <div className="rounded-2xl border border-border/50 bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
          <Link2 className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <h2 className="text-sm font-bold text-foreground">Manga URL</h2>
          <p className="text-xs text-muted-foreground">Paste the series page URL (not a chapter URL).</p>
        </div>
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1 border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                onClick={onLoadDemo}
              >
                <FlaskConical className="h-3.5 w-3.5" /> Demo
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left">
              Load a sample manga to try the full download flow without a live site.
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onParse()
          }}
          data-action="url-input"
          placeholder="https://your-manga-site.com/series/title"
          className="h-11 flex-1 border-border/50 bg-gradient-to-r from-rose-50/30 to-pink-50/20 dark:from-rose-950/30 dark:to-pink-950/20 text-sm focus-visible:ring-rose-400 focus-visible:bg-background transition-colors"
        />
        <MotionButton
          onClick={onParse}
          disabled={parsing || !url.trim()}
          data-action="parse"
          {...buttonHover}
          className="h-11 gap-2 bg-gradient-to-r from-rose-600 to-pink-600 dark:from-rose-500 dark:to-pink-500 px-5 text-sm font-semibold hover:from-rose-700 hover:to-pink-700 dark:hover:from-rose-600 dark:hover:to-pink-600 shadow-sm shadow-rose-500/20 dark:shadow-rose-500/10"
        >
          {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {parsing ? (bypassing ? 'Bypassing…' : 'Parsing…') : 'Parse'}
        </MotionButton>
      </div>

      {/* Browser-bypass progress indicator */}
      {bypassing && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={slideInTop}
          className="mt-3 flex items-center gap-2 rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-950/50 p-3"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-600 dark:text-violet-400" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-violet-900 dark:text-violet-200">Browser bypass in progress</p>
            <p className="text-[11px] text-violet-700 dark:text-violet-300">
              {bypassStage || 'Launching headless Chromium to solve the Cloudflare challenge…'}
            </p>
            <p className="mt-1 text-[10px] text-violet-500 dark:text-violet-300">
              This can take up to ~75s. If it fails, use the manual cookie bypass below.
            </p>
          </div>
        </motion.div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        <Sparkles className="h-3 w-3" />
        <span>Try:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setUrl(ex)}
            className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-muted-foreground transition-colors hover:bg-rose-100 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
          >
            {ex.replace('https://', '')}
          </button>
        ))}
      </div>

      {/* Cloudflare-specific rich error panel */}
      {cfInfo?.kind === 'cloudflare' && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={slideInTop}
          className="mt-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 p-3"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Cloudflare-protected site {cfInfo.site ? `· ${cfInfo.site}` : ''}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                {cfInfo.detail}
              </p>
              {cfInfo.hint && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">{cfInfo.hint}</p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                <MotionButton
                  size="sm"
                  {...buttonHover}
                  className="h-7 gap-1 bg-amber-600 dark:bg-amber-500 text-[11px] hover:bg-amber-700 dark:hover:bg-amber-600"
                  onClick={onRetryWithBrowser}
                  disabled={parsing}
                >
                  {parsing && bypassing ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ShieldAlert className="h-3 w-3" />
                  )}
                  {parsing && bypassing ? 'Bypassing…' : 'Retry with browser bypass'}
                </MotionButton>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 border-amber-300 dark:border-amber-700 bg-card text-[11px] text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                  onClick={() => setManualOpen((v) => !v)}
                >
                  <KeyRound className="h-3 w-3" />
                  {manualOpen ? 'Hide manual bypass' : 'Manual cookie bypass'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 border-amber-300 dark:border-amber-700 bg-card text-[11px] text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                  onClick={onLoadDemo}
                >
                  <FlaskConical className="h-3 w-3" /> Demo Mode
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Manual cookie bypass panel — the reliable fallback for strict CF sites */}
      <Collapsible open={manualOpen} onOpenChange={setManualOpen} className="mt-3">
        <CollapsibleTrigger asChild>
          {cfInfo?.kind !== 'cloudflare' && (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-xl border border-border bg-accent/50 p-2.5 text-left text-xs text-muted-foreground transition-colors hover:bg-accent"
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="flex-1 font-medium">
                Manual cookie bypass — paste your own cookies to bypass Cloudflare
              </span>
              {manualOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-2 rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/40 dark:bg-violet-950/20 p-3">
          <div className="mb-2 flex items-center gap-2">
            <KeyRound className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            <p className="text-xs font-bold text-violet-900 dark:text-violet-200">Manual cookie bypass</p>
            <Badge variant="secondary" className="ml-auto bg-violet-100 dark:bg-violet-950/50 text-[10px] text-violet-700 dark:text-violet-300">
              always works
            </Badge>
          </div>
          <p className="mb-3 text-[11px] leading-relaxed text-violet-800 dark:text-violet-300">
            Open the URL in your own browser, solve the Cloudflare challenge once, then copy your
            cookies and User-Agent here. The app reuses your real Cloudflare clearance — no
            headless browser required.
          </p>
          <ol className="mb-3 space-y-1 text-[11px] text-violet-700 dark:text-violet-300">
            <li className="flex gap-1.5">
              <span className="font-bold">1.</span>
              <span>
                Open{' '}
                <a
                  href={url || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-mono text-violet-900 dark:text-violet-200 underline decoration-dotted underline-offset-2"
                >
                  {url || 'the URL'}
                  <ExternalLink className="h-3 w-3" />
                </a>{' '}
                in your browser and solve the challenge.
              </span>
            </li>
            <li className="flex gap-1.5">
              <span className="font-bold">2.</span>
              <span>
                DevTools → Application → Cookies → copy all cookies (especially{' '}
                <code className="rounded bg-violet-100 dark:bg-violet-950/50 px-1 text-violet-900 dark:text-violet-200">cf_clearance</code>).
              </span>
            </li>
            <li className="flex gap-1.5">
              <span className="font-bold">3.</span>
              <span>
                DevTools → Console → run{' '}
                <code className="rounded bg-violet-100 dark:bg-violet-950/50 px-1 text-violet-900 dark:text-violet-200">navigator.userAgent</code>{' '}
                → copy the output.
              </span>
            </li>
            <li className="flex gap-1.5">
              <span className="font-bold">4.</span>
              <span>Paste both below and hit “Parse with cookies”.</span>
            </li>
          </ol>

          <div className="space-y-2">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <Label htmlFor="manual-cookies" className="text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                  Cookies
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 gap-1 px-2 text-[10px] text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-950/50"
                  onClick={() => onPasteFromClipboard('cookies')}
                >
                  <ClipboardPaste className="h-3 w-3" /> Paste
                </Button>
              </div>
              <Textarea
                id="manual-cookies"
                value={manualCookies}
                onChange={(e) => setManualCookies(e.target.value)}
                placeholder="cf_clearance=abc123; session_id=xyz; __cf_bm=def456; ..."
                className="min-h-[72px] resize-y border-violet-200 dark:border-violet-800 bg-card font-mono text-[11px] text-foreground focus-visible:ring-violet-400"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <Label htmlFor="manual-ua" className="text-[11px] font-semibold text-violet-900 dark:text-violet-200">
                  User-Agent
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 gap-1 px-2 text-[10px] text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-950/50"
                  onClick={() => onPasteFromClipboard('ua')}
                >
                  <ClipboardPaste className="h-3 w-3" /> Paste
                </Button>
              </div>
              <Input
                id="manual-ua"
                value={manualUA}
                onChange={(e) => setManualUA(e.target.value)}
                placeholder="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ..."
                className="h-9 border-violet-200 dark:border-violet-800 bg-card font-mono text-[11px] text-foreground focus-visible:ring-violet-400"
              />
            </div>
            <MotionButton
              size="sm"
              {...buttonHover}
              className="h-8 w-full gap-2 bg-violet-600 dark:bg-violet-500 text-[11px] font-semibold hover:bg-violet-700 dark:hover:bg-violet-600"
              onClick={onManualBypass}
              disabled={parsing || !url.trim() || !manualCookies.trim()}
            >
              {parsing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              {parsing ? 'Parsing with cookies…' : 'Parse with cookies'}
            </MotionButton>
            <p className="text-[10px] leading-relaxed text-violet-500 dark:text-violet-300">
              Tip: cookies expire (cf_clearance usually lasts 1–2 hours). Re-paste if downloads
              start failing. Saved sessions auto-fill when you enter a URL.
            </p>

            {/* Saved Sessions quick-access */}
            {savedSessions.length > 0 && (
              <div className="mt-2 rounded-xl border border-violet-200/60 dark:border-violet-800/40 bg-violet-50/30 dark:bg-violet-950/10 p-2">
                <p className="text-[10px] font-semibold text-violet-700 dark:text-violet-400">
                  Saved sessions — click to auto-fill
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {savedSessions.map((s) => (
                    <button
                      key={s.domain}
                      type="button"
                      onClick={() => {
                        setUrl(`https://${s.domain}`)
                        setManualCookies(s.entry.cookies)
                        setManualUA(s.entry.userAgent)
                        setManualOpen(true)
                        toast({
                          title: 'Session loaded',
                          description: `Auto-filled cookies for ${s.domain}`,
                        })
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-violet-300 dark:border-violet-700 bg-violet-100 dark:bg-violet-900/50 px-2 py-0.5 text-[10px] text-violet-700 dark:text-violet-300 hover:bg-violet-200 dark:hover:bg-violet-800/50 transition-colors"
                    >
                      <Clock className="h-2.5 w-2.5" />
                      {s.domain}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteBypassCookies(s.domain)
                          setSavedSessions(getAllSavedBypasses())
                          toast({ title: 'Session removed', description: `Deleted saved cookies for ${s.domain}` })
                        }}
                        className="ml-0.5 grid h-3.5 w-3.5 place-items-center rounded-full text-violet-400 hover:text-rose-500 dark:text-violet-500 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Blocked / rate-limited error panel */}
      {cfInfo?.kind === 'blocked' && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={slideInTop}
          className="mt-3 rounded-xl border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/30 p-3"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-orange-900 dark:text-orange-200">Request blocked</p>
              <p className="mt-1 text-[11px] leading-relaxed text-orange-800 dark:text-orange-300">{cfInfo.detail}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-orange-700 dark:text-orange-400">
                The site&apos;s firewall or bot protection refused the request. Try again later or
                pick a different source.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* HTTP error panel */}
      {cfInfo?.kind === 'http_error' && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={slideInTop}
          className="mt-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-rose-900 dark:text-rose-200">Site error</p>
              <p className="mt-1 text-[11px] leading-relaxed text-rose-800 dark:text-rose-300">{cfInfo.detail}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-rose-700 dark:text-rose-400">
                Double-check the URL points to a manga series page. If the site is down, retry in a
                moment.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Network error panel */}
      {cfInfo?.kind === 'network' && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={slideInTop}
          className="mt-3 rounded-xl border border-border bg-accent/50 p-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-foreground">Network error</p>
              <p className="mt-1 text-[11px] leading-relaxed text-foreground">{cfInfo.detail}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                Could not reach the site. Check your connection or the URL spelling.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Manual bypass failed */}
      {cfInfo?.kind === 'manual_failed' && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={slideInTop}
          className="mt-3 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-3"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-rose-900 dark:text-rose-200">Manual cookies didn&apos;t work</p>
              <p className="mt-1 text-[11px] leading-relaxed text-rose-800 dark:text-rose-300">{cfInfo.detail}</p>
              {cfInfo.hint && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-rose-700 dark:text-rose-400">{cfInfo.hint}</p>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* Fallback generic error (no structured payload) */}
      {parseError &&
        !cfInfo &&
        (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={slideInTop}
            className="mt-3 flex items-start gap-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 p-3 text-xs text-rose-700 dark:text-rose-400 ring-1 ring-rose-200 dark:ring-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="font-medium">{parseError}</span>
          </motion.div>
        )}

      {manga && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeIn}
          className="mt-4 rounded-xl border border-emerald-100 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 p-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <motion.span
              aria-hidden
              animate={{ scale: [1, 1.2, 1], opacity: [1, 0.6, 1] }}
              transition={{ duration: 2, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.5 }}
              className="h-2 w-2 rounded-full bg-emerald-500"
            />
            Loaded · {manga.chapters.length} chapters
            {(manga as any).bypassUsed && (
              <Badge variant="secondary" className="ml-1 gap-1 bg-violet-100 dark:bg-violet-950/50 text-[10px] text-violet-700 dark:text-violet-300">
                <CheckCircle2 className="h-2.5 w-2.5" />
                {(manga as any).bypassMethod === 'manual_cf_clearance'
                  ? 'cf_clearance'
                  : (manga as any).bypassMethod === 'manual_cookies'
                    ? 'manual cookies'
                    : 'browser bypass'}
              </Badge>
            )}
            {(manga as any).bypassMethod === 'mangadex_api' && (
              <Badge variant="secondary" className="ml-1 gap-1 bg-emerald-100 dark:bg-emerald-950/50 text-[10px] text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-2.5 w-2.5" />
                MangaDex API
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm font-bold text-foreground">{manga.title}</p>
          {manga.site && <p className="text-[11px] text-muted-foreground">source: {manga.site}</p>}
        </motion.div>
      )}

      {/* Tips card */}
      <div className="mt-3 flex items-start gap-2 rounded-lg bg-accent/50 p-2.5 text-[11px] text-muted-foreground ring-1 ring-border">
        <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
        <span>
          Use the series page URL (the one that lists all chapters), not a single chapter reader.
          For Cloudflare sites, click <span className="font-medium">Manual cookie bypass</span> below
          to paste your own cookies.
        </span>
      </div>

      {/* Settings */}
      <div className="mt-6 border-t border-border/50 pt-4">
        <Tabs defaultValue="quality">
          <TabsList className="grid w-full grid-cols-3 bg-rose-50/60 dark:bg-rose-950/30">
            <TabsTrigger value="quality" className="text-xs data-[state=active]:bg-card">
              Quality
            </TabsTrigger>
            <TabsTrigger value="speed" className="text-xs data-[state=active]:bg-card">
              Concurrency
            </TabsTrigger>
            <TabsTrigger value="format" className="text-xs data-[state=active]:bg-card">
              Format
            </TabsTrigger>
          </TabsList>

          <TabsContent value="quality" className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setSettings({ quality: p.value })}
                  className={`flex-1 rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                    settings.quality === p.value
                      ? 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/50 shadow-sm'
                      : 'border-border bg-card hover:border-rose-200'
                  }`}
                >
                  <div className="font-bold text-foreground">{p.label}</div>
                  <div className="text-[10px] text-muted-foreground">{p.hint}</div>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <Slider
                value={[settings.quality]}
                min={10}
                max={100}
                step={1}
                onValueChange={(v) => setSettings({ quality: v[0] })}
                className="flex-1"
              />
              <Badge variant="secondary" className="min-w-[3rem] justify-center bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400">
                {settings.quality}
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground">
              JPEG re-encode quality. Higher = bigger, crisper pages.
            </p>
          </TabsContent>

          <TabsContent value="speed" className="mt-4 space-y-3">
            <div className="flex items-center gap-3">
              <Slider
                value={[settings.workers]}
                min={4}
                max={200}
                step={4}
                onValueChange={(v) => setSettings({ workers: v[0] })}
                className="flex-1"
              />
              <Badge variant="secondary" className="min-w-[3rem] justify-center bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                {settings.workers}
              </Badge>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Parallel image downloads per chapter. 64 is a safe default; raise it for fast sites,
              lower it for rate-limited ones.
            </p>
          </TabsContent>

          <TabsContent value="format" className="mt-4 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'pdf', label: 'PDF', hint: 'Single file, all pages', icon: '📄' },
                { id: 'cbz', label: 'CBZ', hint: 'Comic Book Zip', icon: '📚' },
                { id: 'zip', label: 'ZIP', hint: 'Plain image archive', icon: '🗜️' },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setSettings({ format: f.id })}
                  className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-all ${
                    settings.format === f.id
                      ? 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/50 shadow-sm'
                      : 'border-border bg-card hover:border-rose-200'
                  }`}
                >
                  <div className="text-base leading-none">{f.icon}</div>
                  <div className="mt-1 font-bold text-foreground">{f.label}</div>
                  <div className="text-[10px] text-muted-foreground">{f.hint}</div>
                </button>
              ))}
            </div>
            <div className="rounded-lg bg-accent/40 p-2.5 text-[11px] leading-relaxed text-muted-foreground">
              {settings.format === 'pdf' && (
                <span><b className="text-foreground">PDF</b> — best for reading on phones, tablets, e-readers. Each chapter becomes one PDF with one image per page.</span>
              )}
              {settings.format === 'cbz' && (
                <span><b className="text-foreground">CBZ</b> — open with Komga, Kavita, Tachiyashi, CDisplayEx. A zip of <code className="rounded bg-card px-1">0001.jpg, 0002.jpg…</code> renamed <code className="rounded bg-card px-1">.cbz</code>.</span>
              )}
              {settings.format === 'zip' && (
                <span><b className="text-foreground">ZIP</b> — a plain zip of JPEGs. Use when you want the raw images without a comic-reader wrapper.</span>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

// ---- Error helper ----
interface ErrorPayload {
  kind?: string
  error?: string
  detail?: string
  hint?: string
  site?: string
}

class ParseError extends Error {
  payload: ErrorPayload
  userMessage: string
  constructor(payload: ErrorPayload) {
    super(payload.error || payload.detail || 'Failed to parse')
    this.payload = payload
    if (payload.kind === 'cloudflare') {
      this.userMessage = `Cloudflare-protected site${payload.site ? ` (${payload.site})` : ''}. The automatic bypass couldn't solve the challenge — try the manual cookie bypass below.`
    } else if (payload.kind === 'manual_failed') {
      this.userMessage = payload.detail || 'The pasted cookies did not unlock the page.'
    } else if (payload.kind === 'blocked') {
      this.userMessage = payload.detail || 'The site blocked the request.'
    } else if (payload.kind === 'http_error') {
      this.userMessage = payload.detail || 'The site returned an HTTP error.'
    } else if (payload.kind === 'network') {
      this.userMessage = `Network error: ${payload.detail || 'could not reach the site.'}`
    } else {
      this.userMessage = payload.error || payload.detail || 'Failed to parse the manga page.'
    }
  }
}
