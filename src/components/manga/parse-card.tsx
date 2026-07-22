'use client'

import { useState } from 'react'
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
import type { MangaInfo } from '@shared/types'
import { getDemoManga } from '@shared/demoData'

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
    <div className="rounded-2xl border border-rose-100 bg-white p-5 shadow-sm shadow-rose-100/40">
      <div className="mb-4 flex items-center gap-2">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600">
          <Link2 className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <h2 className="text-sm font-bold text-slate-900">Manga URL</h2>
          <p className="text-xs text-slate-500">Paste the series page URL (not a chapter URL).</p>
        </div>
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                className="h-8 gap-1 border-rose-200 text-xs text-rose-700 hover:bg-rose-50"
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
          placeholder="https://your-manga-site.com/series/title"
          className="h-11 flex-1 border-rose-100 bg-rose-50/30 text-sm focus-visible:ring-rose-400"
        />
        <Button
          onClick={onParse}
          disabled={parsing || !url.trim()}
          className="h-11 gap-2 bg-rose-600 px-5 text-sm font-semibold hover:bg-rose-700"
        >
          {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {parsing ? (bypassing ? 'Bypassing…' : 'Parsing…') : 'Parse'}
        </Button>
      </div>

      {/* Browser-bypass progress indicator */}
      {bypassing && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 p-3">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-violet-600" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-violet-900">Browser bypass in progress</p>
            <p className="text-[11px] text-violet-700">
              {bypassStage || 'Launching headless Chromium to solve the Cloudflare challenge…'}
            </p>
            <p className="mt-1 text-[10px] text-violet-500">
              This can take up to ~75s. If it fails, use the manual cookie bypass below.
            </p>
          </div>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
        <Sparkles className="h-3 w-3" />
        <span>Try:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setUrl(ex)}
            className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-700"
          >
            {ex.replace('https://', '')}
          </button>
        ))}
      </div>

      {/* Cloudflare-specific rich error panel */}
      {cfInfo?.kind === 'cloudflare' && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-amber-900">
                Cloudflare-protected site {cfInfo.site ? `· ${cfInfo.site}` : ''}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
                {cfInfo.detail}
              </p>
              {cfInfo.hint && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-amber-700">{cfInfo.hint}</p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  className="h-7 gap-1 bg-amber-600 text-[11px] hover:bg-amber-700"
                  onClick={onRetryWithBrowser}
                  disabled={parsing}
                >
                  {parsing && bypassing ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ShieldAlert className="h-3 w-3" />
                  )}
                  {parsing && bypassing ? 'Bypassing…' : 'Retry with browser bypass'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 border-amber-300 bg-white text-[11px] text-amber-700 hover:bg-amber-50"
                  onClick={() => setManualOpen((v) => !v)}
                >
                  <KeyRound className="h-3 w-3" />
                  {manualOpen ? 'Hide manual bypass' : 'Manual cookie bypass'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1 border-amber-300 bg-white text-[11px] text-amber-700 hover:bg-amber-50"
                  onClick={onLoadDemo}
                >
                  <FlaskConical className="h-3 w-3" /> Demo Mode
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manual cookie bypass panel — the reliable fallback for strict CF sites */}
      <Collapsible open={manualOpen} onOpenChange={setManualOpen} className="mt-3">
        <CollapsibleTrigger asChild>
          {cfInfo?.kind !== 'cloudflare' && (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left text-xs text-slate-600 transition-colors hover:bg-slate-100"
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span className="flex-1 font-medium">
                Manual cookie bypass — paste your own cookies to bypass Cloudflare
              </span>
              {manualOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-2 rounded-xl border border-violet-200 bg-violet-50/40 p-3">
          <div className="mb-2 flex items-center gap-2">
            <KeyRound className="h-3.5 w-3.5 text-violet-600" />
            <p className="text-xs font-bold text-violet-900">Manual cookie bypass</p>
            <Badge variant="secondary" className="ml-auto bg-violet-100 text-[10px] text-violet-700">
              always works
            </Badge>
          </div>
          <p className="mb-3 text-[11px] leading-relaxed text-violet-800">
            Open the URL in your own browser, solve the Cloudflare challenge once, then copy your
            cookies and User-Agent here. The app reuses your real Cloudflare clearance — no
            headless browser required.
          </p>
          <ol className="mb-3 space-y-1 text-[11px] text-violet-700">
            <li className="flex gap-1.5">
              <span className="font-bold">1.</span>
              <span>
                Open{' '}
                <a
                  href={url || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-mono text-violet-900 underline decoration-dotted underline-offset-2"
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
                <code className="rounded bg-violet-100 px-1 text-violet-900">cf_clearance</code>).
              </span>
            </li>
            <li className="flex gap-1.5">
              <span className="font-bold">3.</span>
              <span>
                DevTools → Console → run{' '}
                <code className="rounded bg-violet-100 px-1 text-violet-900">navigator.userAgent</code>{' '}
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
                <Label htmlFor="manual-cookies" className="text-[11px] font-semibold text-violet-900">
                  Cookies
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 gap-1 px-2 text-[10px] text-violet-700 hover:bg-violet-100"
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
                className="min-h-[72px] resize-y border-violet-200 bg-white font-mono text-[11px] text-slate-800 focus-visible:ring-violet-400"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <Label htmlFor="manual-ua" className="text-[11px] font-semibold text-violet-900">
                  User-Agent
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 gap-1 px-2 text-[10px] text-violet-700 hover:bg-violet-100"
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
                className="h-9 border-violet-200 bg-white font-mono text-[11px] text-slate-800 focus-visible:ring-violet-400"
              />
            </div>
            <Button
              size="sm"
              className="h-8 w-full gap-2 bg-violet-600 text-[11px] font-semibold hover:bg-violet-700"
              onClick={onManualBypass}
              disabled={parsing || !url.trim() || !manualCookies.trim()}
            >
              {parsing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
              {parsing ? 'Parsing with cookies…' : 'Parse with cookies'}
            </Button>
            <p className="text-[10px] leading-relaxed text-violet-500">
              Tip: cookies expire (cf_clearance usually lasts 1–2 hours). Re-paste if downloads
              start failing.
            </p>
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Blocked / rate-limited error panel */}
      {cfInfo?.kind === 'blocked' && (
        <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-3">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-orange-900">Request blocked</p>
              <p className="mt-1 text-[11px] leading-relaxed text-orange-800">{cfInfo.detail}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-orange-700">
                The site&apos;s firewall or bot protection refused the request. Try again later or
                pick a different source.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* HTTP error panel */}
      {cfInfo?.kind === 'http_error' && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-rose-900">Site error</p>
              <p className="mt-1 text-[11px] leading-relaxed text-rose-800">{cfInfo.detail}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-rose-700">
                Double-check the URL points to a manga series page. If the site is down, retry in a
                moment.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Network error panel */}
      {cfInfo?.kind === 'network' && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900">Network error</p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-700">{cfInfo.detail}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                Could not reach the site. Check your connection or the URL spelling.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Manual bypass failed */}
      {cfInfo?.kind === 'manual_failed' && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-rose-900">Manual cookies didn&apos;t work</p>
              <p className="mt-1 text-[11px] leading-relaxed text-rose-800">{cfInfo.detail}</p>
              {cfInfo.hint && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-rose-700">{cfInfo.hint}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fallback generic error (no structured payload) */}
      {parseError &&
        !cfInfo &&
        (
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 ring-1 ring-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="font-medium">{parseError}</span>
          </div>
        )}

      {manga && (
        <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Loaded · {manga.chapters.length} chapters
            {(manga as any).bypassUsed && (
              <Badge variant="secondary" className="ml-1 gap-1 bg-violet-100 text-[10px] text-violet-700">
                <CheckCircle2 className="h-2.5 w-2.5" />
                {(manga as any).bypassMethod === 'manual_cf_clearance'
                  ? 'cf_clearance'
                  : (manga as any).bypassMethod === 'manual_cookies'
                    ? 'manual cookies'
                    : 'browser bypass'}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm font-bold text-slate-900">{manga.title}</p>
          {manga.site && <p className="text-[11px] text-slate-500">source: {manga.site}</p>}
        </div>
      )}

      {/* Tips card */}
      <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-500 ring-1 ring-slate-100">
        <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
        <span>
          Use the series page URL (the one that lists all chapters), not a single chapter reader.
          For Cloudflare sites, click <span className="font-medium">Manual cookie bypass</span> below
          to paste your own cookies.
        </span>
      </div>

      {/* Settings */}
      <div className="mt-6 border-t border-slate-100 pt-4">
        <Tabs defaultValue="quality">
          <TabsList className="grid w-full grid-cols-2 bg-rose-50/60">
            <TabsTrigger value="quality" className="text-xs data-[state=active]:bg-white">
              Quality
            </TabsTrigger>
            <TabsTrigger value="speed" className="text-xs data-[state=active]:bg-white">
              Concurrency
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
                      ? 'border-rose-300 bg-rose-50 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-rose-200'
                  }`}
                >
                  <div className="font-bold text-slate-900">{p.label}</div>
                  <div className="text-[10px] text-slate-500">{p.hint}</div>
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
              <Badge variant="secondary" className="min-w-[3rem] justify-center bg-rose-100 text-rose-700">
                {settings.quality}
              </Badge>
            </div>
            <p className="text-[11px] text-slate-500">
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
              <Badge variant="secondary" className="min-w-[3rem] justify-center bg-amber-100 text-amber-700">
                {settings.workers}
              </Badge>
            </div>
            <p className="text-[11px] text-slate-500">
              Parallel image downloads per chapter. 64 is a safe default; raise it for fast sites,
              lower it for rate-limited ones.
            </p>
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
