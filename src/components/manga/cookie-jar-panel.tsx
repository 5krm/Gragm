'use client'

import { useEffect, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Cookie,
  X,
  Trash2,
  Clock,
  Globe,
  Plus,
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Fingerprint,
  Eye,
  EyeOff,
  Inbox,
  ClipboardPaste,
  Check,
  Sparkles,
  ExternalLink,
  ArrowRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  getAllSavedBypasses,
  saveBypassCookies,
  deleteBypassCookies,
  type SavedBypass,
} from '@/lib/cookieJar'
import { useToast } from '@/hooks/use-toast'

interface Props {
  open: boolean
  onClose: () => void
}

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

/** A modal showing all saved Cloudflare bypass cookies per domain.
 *  Redesigned for clarity and ease of use:
 *  - Stronger backdrop + higher z-index for proper layering
 *  - Engaging empty state with clear primary CTA
 *  - Cleaner list cards with quick copy / reveal / delete actions
 *  - "Paste from clipboard" quick-fill in the add form
 *  - Auto-fill UA from the user's browser (one click)
 */
export function CookieJarPanel({ open, onClose }: Props) {
  const [entries, setEntries] = useState<Array<{ domain: string; entry: SavedBypass }>>([])
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [showAddForm, setShowAddForm] = useState(false)
  const [newDomain, setNewDomain] = useState('')
  const [newCookies, setNewCookies] = useState('')
  const [newUA, setNewUA] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const { toast } = useToast()

  const refresh = useCallback(() => setEntries(getAllSavedBypasses()), [])

  useEffect(() => {
    if (open) refresh()
  }, [open, refresh])

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const handleDelete = (domain: string) => {
    deleteBypassCookies(domain)
    refresh()
    toast({ title: `Cleared cookies for ${domain}` })
  }

  const handleClearAll = () => {
    entries.forEach((e) => deleteBypassCookies(e.domain))
    refresh()
    toast({ title: `Cleared all saved cookies (${entries.length} entries)` })
  }

  const handleAdd = () => {
    if (!newDomain.trim() || !newCookies.trim()) {
      toast({ title: 'Domain and cookies are required', variant: 'destructive' })
      return
    }
    const url = newDomain.startsWith('http') ? newDomain : `https://${newDomain}`
    saveBypassCookies(url, newCookies, newUA || DEFAULT_UA)
    setNewDomain('')
    setNewCookies('')
    setNewUA('')
    setShowAddForm(false)
    refresh()
    toast({ title: `Saved cookies for ${newDomain}` })
  }

  const handleCopy = async (text: string, label: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1400)
      toast({ title: `Copied ${label} to clipboard` })
    } catch {
      toast({ title: 'Clipboard not available', variant: 'destructive' })
    }
  }

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text) {
        setNewCookies(text)
        toast({ title: 'Pasted from clipboard' })
      } else {
        toast({ title: 'Clipboard is empty', variant: 'destructive' })
      }
    } catch {
      toast({ title: 'Clipboard not available', variant: 'destructive' })
    }
  }

  const handleFillUA = () => {
    setNewUA(navigator.userAgent)
    toast({ title: 'Filled User-Agent from your browser' })
  }

  // Render via a Portal to document.body so the `fixed inset-0` overlay is
  // always relative to the viewport. The header has `backdrop-blur` which
  // creates a CSS containing block that breaks `position: fixed` for
  // descendants in Chrome/WebKit — without the Portal the dialog would be
  // positioned relative to the header, not the viewport.
  if (typeof document !== 'undefined' && open) {
    return createPortal(
      <AnimatePresence>
        {open && (
          <motion.div
            key="cookie-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[200] grid place-items-center bg-black/70 backdrop-blur-md p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-jar-title"
        >
          <motion.div
            initial={{ scale: 0.96, y: 12, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.97, y: 8, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-2xl ring-1 ring-black/5 dark:ring-white/5"
          >
            {/* Header — compact, clear */}
            <div className="relative overflow-hidden border-b border-border/50 bg-gradient-to-br from-amber-50/70 via-rose-50/40 to-pink-50/30 p-5 dark:from-amber-950/40 dark:via-rose-950/25 dark:to-pink-950/15">
              <div className="absolute right-0 top-0 h-28 w-28 -translate-y-10 translate-x-10 rounded-full bg-amber-500/15 blur-2xl" />
              <div className="absolute left-0 bottom-0 h-20 w-20 translate-y-8 -translate-x-8 rounded-full bg-rose-500/10 blur-2xl" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-lg shadow-amber-500/30">
                    <Cookie className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                      <ShieldCheck className="h-3 w-3" />
                      Cloudflare Bypass Storage
                    </div>
                    <h3 id="cookie-jar-title" className="mt-0.5 text-base font-bold text-foreground">
                      Cookie Jar
                    </h3>
                    <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                      Saved{' '}
                      <code className="rounded bg-amber-100/60 px-1 py-0.5 font-mono text-[10px] text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                        cf_clearance
                      </code>{' '}
                      cookies per site — used to auto-fill the bypass form so you only solve Cloudflare once.
                    </p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  aria-label="Close"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Stat row */}
              <div className="relative mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                <Badge
                  variant="outline"
                  className="border-amber-200 bg-amber-50/60 text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400"
                >
                  <Globe className="mr-1 h-3 w-3" />
                  {entries.length} site{entries.length !== 1 ? 's' : ''}
                </Badge>
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  Auto-expires after 48h
                </span>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {entries.length === 0 && !showAddForm ? (
                <EmptyState onAdd={() => setShowAddForm(true)} />
              ) : (
                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                    {entries.map(({ domain, entry }, idx) => {
                      const isRevealed = revealed[domain]
                      const cfCookie = extractCfClearance(entry.cookies)
                      const ageHours = (Date.now() - entry.savedAt) / (1000 * 60 * 60)
                      const expiresHours = 48 - ageHours
                      const expired = expiresHours <= 0
                      return (
                        <motion.div
                          key={domain}
                          layout
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{ delay: idx * 0.02 }}
                          className="overflow-hidden rounded-xl border border-border/60 bg-gradient-to-br from-card to-muted/20 shadow-sm"
                        >
                          {/* Domain header */}
                          <div className="flex items-center justify-between gap-2 border-b border-border/40 bg-muted/30 p-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <Globe className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                              <span className="truncate text-sm font-bold text-foreground" title={domain}>
                                {domain}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {cfCookie ? (
                                <Badge
                                  variant="outline"
                                  className="border-emerald-200 bg-emerald-50/60 text-[9px] text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400"
                                >
                                  <ShieldCheck className="mr-1 h-2.5 w-2.5" />
                                  cf_clearance
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="border-amber-200 bg-amber-50/60 text-[9px] text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400"
                                >
                                  <ShieldAlert className="mr-1 h-2.5 w-2.5" />
                                  no cf_clearance
                                </Badge>
                              )}
                              <button
                                onClick={() => handleDelete(domain)}
                                className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                                title={`Delete cookies for ${domain}`}
                                aria-label={`Delete cookies for ${domain}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Body */}
                          <div className="space-y-2 p-3">
                            {/* Age / expiry */}
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="flex items-center gap-1 text-muted-foreground">
                                <Clock className="h-3 w-3" />
                                Saved {formatAge(ageHours)}
                              </span>
                              {expired ? (
                                <span className="font-semibold text-rose-600 dark:text-rose-400">Expired</span>
                              ) : (
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  Expires in {formatExpiry(expiresHours)}
                                </span>
                              )}
                            </div>

                            {/* Cookies row */}
                            <div className="rounded-lg bg-muted/30 p-2">
                              <div className="mb-1 flex items-center justify-between">
                                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                                  <KeyRound className="h-3 w-3" />
                                  Cookies
                                </span>
                                <div className="flex items-center gap-0.5">
                                  <IconButton
                                    onClick={() =>
                                      setRevealed((r) => ({ ...r, [domain]: !r[domain] }))
                                    }
                                    title={isRevealed ? 'Hide' : 'Reveal'}
                                  >
                                    {isRevealed ? (
                                      <EyeOff className="h-3 w-3" />
                                    ) : (
                                      <Eye className="h-3 w-3" />
                                    )}
                                  </IconButton>
                                  <IconButton
                                    onClick={() =>
                                      handleCopy(entry.cookies, 'cookies', `c-${domain}`)
                                    }
                                    title="Copy cookies"
                                  >
                                    {copied === `c-${domain}` ? (
                                      <Check className="h-3 w-3 text-emerald-500" />
                                    ) : (
                                      <ClipboardPaste className="h-3 w-3" />
                                    )}
                                  </IconButton>
                                </div>
                              </div>
                              <div
                                className={`break-all font-mono text-[10px] leading-relaxed text-muted-foreground transition-all ${
                                  isRevealed ? '' : 'blur-sm select-none'
                                }`}
                              >
                                {entry.cookies}
                              </div>
                            </div>

                            {/* User-Agent row */}
                            {entry.userAgent && (
                              <div className="rounded-lg bg-muted/30 p-2">
                                <div className="mb-1 flex items-center justify-between">
                                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                                    <Fingerprint className="h-3 w-3" />
                                    User-Agent
                                  </span>
                                  <IconButton
                                    onClick={() =>
                                      handleCopy(entry.userAgent, 'User-Agent', `u-${domain}`)
                                    }
                                    title="Copy User-Agent"
                                  >
                                    {copied === `u-${domain}` ? (
                                      <Check className="h-3 w-3 text-emerald-500" />
                                    ) : (
                                      <ClipboardPaste className="h-3 w-3" />
                                    )}
                                  </IconButton>
                                </div>
                                <div className="break-all font-mono text-[10px] leading-relaxed text-muted-foreground">
                                  {entry.userAgent}
                                </div>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>

                  {/* Add new entry form */}
                  <AnimatePresence>
                    {showAddForm && (
                      <AddEntryForm
                        newDomain={newDomain}
                        setNewDomain={setNewDomain}
                        newCookies={newCookies}
                        setNewCookies={setNewCookies}
                        newUA={newUA}
                        setNewUA={setNewUA}
                        onAdd={handleAdd}
                        onCancel={() => {
                          setShowAddForm(false)
                          setNewDomain('')
                          setNewCookies('')
                          setNewUA('')
                        }}
                        onPasteClipboard={handlePasteFromClipboard}
                        onFillUA={handleFillUA}
                      />
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-between gap-2 border-t border-border/50 bg-muted/30 p-3 sm:p-4">
              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <Sparkles className="h-3 w-3 text-amber-500" />
                <span className="hidden sm:inline">Cookies auto-fill when parsing a saved site</span>
                <span className="sm:hidden">Auto-fills on parse</span>
              </div>
              <div className="flex items-center gap-2">
                {entries.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
                    onClick={handleClearAll}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear all
                  </Button>
                )}
                <Button
                  size="sm"
                  className="h-8 gap-1 bg-gradient-to-r from-amber-500 to-rose-500 text-xs text-white shadow-sm hover:from-amber-600 hover:to-rose-600"
                  onClick={() => setShowAddForm((v) => !v)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showAddForm ? 'Cancel' : 'Add manually'}
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>,
      document.body,
    )
  }
  return null
}

/* --------------------------- Sub-components --------------------------- */

function IconButton({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode
  onClick: () => void
  title: string
}) {
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={onClick}
            aria-label={title}
            className="grid h-6 w-6 place-items-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {children}
          </button>
        </TooltipTrigger>
        <TooltipContent className="text-xs">{title}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="grid place-items-center px-4 py-10 text-center sm:py-14">
      {/* Animated cookie illustration */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative mb-5"
      >
        <div className="absolute inset-0 -z-10 rounded-full bg-amber-500/15 blur-2xl" />
        <motion.div
          animate={{ rotate: [-4, 4, -4] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          className="grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-br from-amber-100 to-rose-100 text-amber-600 shadow-lg ring-1 ring-amber-200/50 dark:from-amber-950/60 dark:to-rose-950/40 dark:text-amber-400 dark:ring-amber-800/40"
        >
          <Cookie className="h-9 w-9" />
        </motion.div>
        {/* Sparkle accents */}
        <motion.span
          animate={{ scale: [0.6, 1, 0.6], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2, repeat: Infinity, delay: 0.3 }}
          className="absolute -right-2 -top-1 text-amber-400"
        >
          <Sparkles className="h-4 w-4" />
        </motion.span>
        <motion.span
          animate={{ scale: [0.6, 1, 0.6], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2.4, repeat: Infinity, delay: 0.9 }}
          className="absolute -left-2 bottom-0 text-rose-400"
        >
          <Sparkles className="h-3 w-3" />
        </motion.span>
      </motion.div>

      <h4 className="text-sm font-bold text-foreground">No saved cookies yet</h4>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">
        When you check{' '}
        <span className="font-semibold text-foreground">"Remember cookies for this site"</span> while
        using the manual bypass, those cookies appear here for one-click reuse.
      </p>

      {/* Quick how-to */}
      <div className="mt-5 grid w-full max-w-md gap-2 text-left">
        <Step
          n={1}
          text="Open the manga site in your browser and solve the Cloudflare challenge"
        />
        <Step
          n={2}
          text="Copy the cookie header from DevTools → Application → Cookies"
        />
        <Step n={3} text="Paste it here, or use the bypass form in the URL card" />
      </div>

      <Button
        size="sm"
        className="mt-6 h-9 gap-1.5 bg-gradient-to-r from-amber-500 to-rose-500 text-xs font-semibold text-white shadow-md shadow-amber-500/20 hover:from-amber-600 hover:to-rose-600"
        onClick={onAdd}
      >
        <Plus className="h-4 w-4" />
        Add cookies manually
        <ArrowRight className="h-3.5 w-3.5" />
      </Button>
    </div>
  )
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-border/40 bg-muted/20 p-2.5">
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
        {n}
      </span>
      <p className="text-[11px] leading-relaxed text-muted-foreground">{text}</p>
    </div>
  )
}

function AddEntryForm({
  newDomain,
  setNewDomain,
  newCookies,
  setNewCookies,
  newUA,
  setNewUA,
  onAdd,
  onCancel,
  onPasteClipboard,
  onFillUA,
}: {
  newDomain: string
  setNewDomain: (v: string) => void
  newCookies: string
  setNewCookies: (v: string) => void
  newUA: string
  setNewUA: (v: string) => void
  onAdd: () => void
  onCancel: () => void
  onPasteClipboard: () => void
  onFillUA: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden rounded-xl border border-amber-200/70 bg-amber-50/40 dark:border-amber-800/50 dark:bg-amber-950/15"
    >
      <div className="space-y-3 p-4">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
          <Plus className="h-3 w-3" />
          Add new bypass entry
        </div>

        <div>
          <Label
            htmlFor="new-domain"
            className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Domain or URL
          </Label>
          <Input
            id="new-domain"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder="manga4life.com or https://manga4life.com/manga/..."
            className="mt-1 h-9 text-xs"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <Label
              htmlFor="new-cookies"
              className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Cookie header
            </Label>
            <button
              onClick={onPasteClipboard}
              className="mb-1 flex items-center gap-1 rounded-md bg-background/60 px-2 py-0.5 text-[10px] font-medium text-amber-700 transition-colors hover:bg-background dark:text-amber-400"
            >
              <ClipboardPaste className="h-3 w-3" />
              Paste
            </button>
          </div>
          <Textarea
            id="new-cookies"
            value={newCookies}
            onChange={(e) => setNewCookies(e.target.value)}
            placeholder="cf_clearance=abc123; session_id=xyz; ..."
            className="mt-1 min-h-[70px] font-mono text-[10px]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <Label
              htmlFor="new-ua"
              className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              User-Agent <span className="font-normal text-muted-foreground/70">(optional)</span>
            </Label>
            <button
              onClick={onFillUA}
              className="mb-1 flex items-center gap-1 rounded-md bg-background/60 px-2 py-0.5 text-[10px] font-medium text-amber-700 transition-colors hover:bg-background dark:text-amber-400"
            >
              <Fingerprint className="h-3 w-3" />
              Use mine
            </button>
          </div>
          <Input
            id="new-ua"
            value={newUA}
            onChange={(e) => setNewUA(e.target.value)}
            placeholder={DEFAULT_UA}
            className="mt-1 h-9 font-mono text-[10px]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            size="sm"
            className="h-8 gap-1 bg-amber-500 text-xs text-white hover:bg-amber-600"
            onClick={onAdd}
          >
            <Plus className="h-3.5 w-3.5" />
            Save entry
          </Button>
        </div>
      </div>
    </motion.div>
  )
}

/* --------------------------- Helpers --------------------------- */

function formatAge(hours: number): string {
  if (hours < 1) return `${Math.round(hours * 60)}m ago`
  if (hours < 24) return `${Math.round(hours)}h ago`
  return `${Math.round(hours / 24)}d ago`
}

function formatExpiry(hours: number): string {
  if (hours < 1) return `${Math.round(hours * 60)}m`
  if (hours < 24) return `${Math.round(hours)}h`
  return `${Math.round(hours / 24)}d`
}

/** Try to extract cf_clearance value from a cookie string for the badge. */
function extractCfClearance(cookies: string): string | null {
  const m = cookies.match(/cf_clearance=([^;]+)/i)
  return m ? m[1] : null
}
