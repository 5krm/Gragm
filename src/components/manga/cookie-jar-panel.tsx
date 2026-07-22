'use client'

import { useEffect, useState } from 'react'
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
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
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

/** A modal showing all saved Cloudflare bypass cookies per domain.
 *  Allows the user to add new cookies manually, view/copy existing ones,
 *  delete individual entries, or clear all. */
export function CookieJarPanel({ open, onClose }: Props) {
  const [entries, setEntries] = useState<Array<{ domain: string; entry: SavedBypass }>>([])
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [showAddForm, setShowAddForm] = useState(false)
  const [newDomain, setNewDomain] = useState('')
  const [newCookies, setNewCookies] = useState('')
  const [newUA, setNewUA] = useState('')
  const { toast } = useToast()

  const refresh = () => setEntries(getAllSavedBypasses())

  useEffect(() => {
    if (open) refresh()
  }, [open])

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
    // Normalize: if user pasted a URL, save with that URL (getDomain handles it)
    const url = newDomain.startsWith('http') ? newDomain : `https://${newDomain}`
    saveBypassCookies(url, newCookies, newUA || defaultUA())
    setNewDomain('')
    setNewCookies('')
    setNewUA('')
    setShowAddForm(false)
    refresh()
    toast({ title: `Saved cookies for ${newDomain}` })
  }

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    toast({ title: `Copied ${label} to clipboard` })
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="cookie-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 backdrop-blur-sm p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, y: 10, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 6, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl"
          >
            {/* Header */}
            <div className="relative overflow-hidden border-b border-border/40 bg-gradient-to-br from-amber-50/60 via-rose-50/40 to-pink-50/30 p-5 dark:from-amber-950/30 dark:via-rose-950/20 dark:to-pink-950/10">
              <div className="absolute right-0 top-0 h-32 w-32 -translate-y-12 translate-x-12 rounded-full bg-amber-500/10 blur-2xl" />
              <div className="relative flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-lg shadow-amber-500/30">
                    <Cookie className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                      <ShieldCheck className="h-3 w-3" />
                      Cloudflare Bypass Storage
                    </div>
                    <h3 className="mt-0.5 text-base font-bold text-foreground">Cookie Jar</h3>
                    <p className="mt-1 max-w-md text-xs text-muted-foreground">
                      Saved <code className="rounded bg-muted/60 px-1 font-mono text-[10px]">cf_clearance</code> cookies and User-Agents per site. Used to auto-fill the manual bypass form for sites you've previously solved.
                    </p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {/* Stat row */}
              <div className="relative mt-3 flex items-center gap-3 text-[11px]">
                <Badge variant="outline" className="border-amber-200 bg-amber-50/60 text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400">
                  <Globe className="mr-1 h-3 w-3" />
                  {entries.length} site{entries.length !== 1 ? 's' : ''}
                </Badge>
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  Auto-expires after 48h
                </span>
              </div>
            </div>

            {/* Body: list of saved entries */}
            <div className="flex-1 overflow-y-auto p-4">
              {entries.length === 0 && !showAddForm ? (
                <div className="grid place-items-center py-12 text-center">
                  <div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-muted/40 text-muted-foreground/40">
                    <Inbox className="h-7 w-7" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">No saved cookies yet</p>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    When you use the "Manual cookie bypass" feature and check "Remember cookies for this site", the cookies will be saved here for quick reuse.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-4 h-8 gap-1 text-xs"
                    onClick={() => setShowAddForm(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add manually
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                    {entries.map(({ domain, entry }) => {
                      const isRevealed = revealed[domain]
                      const cfCookie = extractCfClearance(entry.cookies)
                      const ageHours = (Date.now() - entry.savedAt) / (1000 * 60 * 60)
                      const expiresHours = 48 - ageHours
                      return (
                        <motion.div
                          key={domain}
                          layout
                          initial={{ opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          className="overflow-hidden rounded-xl border border-border/50 bg-gradient-to-br from-card to-muted/20"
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
                                <Badge variant="outline" className="border-emerald-200 bg-emerald-50/60 text-[9px] text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400">
                                  <ShieldCheck className="mr-1 h-2.5 w-2.5" />
                                  cf_clearance
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="border-amber-200 bg-amber-50/60 text-[9px] text-amber-700 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400">
                                  <ShieldAlert className="mr-1 h-2.5 w-2.5" />
                                  no cf_clearance
                                </Badge>
                              )}
                              <button
                                onClick={() => handleDelete(domain)}
                                className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                                title={`Delete cookies for ${domain}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          {/* Body */}
                          <div className="space-y-2 p-3">
                            {/* Age / expiry */}
                            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                Saved {ageHours < 1 ? `${Math.round(ageHours * 60)}m ago` : `${Math.round(ageHours)}h ago`}
                              </span>
                              {expiresHours > 0 ? (
                                <span className="text-emerald-600 dark:text-emerald-400">
                                  Expires in {expiresHours < 1 ? `${Math.round(expiresHours * 60)}m` : `${Math.round(expiresHours)}h`}
                                </span>
                              ) : (
                                <span className="text-rose-600 dark:text-rose-400">Expired</span>
                              )}
                            </div>
                            {/* Cookies */}
                            <div className="rounded-lg bg-muted/30 p-2">
                              <div className="mb-1 flex items-center justify-between">
                                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                                  <KeyRound className="h-3 w-3" />
                                  Cookies
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => setRevealed((r) => ({ ...r, [domain]: !r[domain] }))}
                                    className="grid h-6 w-6 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                                    title={isRevealed ? 'Hide' : 'Reveal'}
                                  >
                                    {isRevealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                                  </button>
                                  <button
                                    onClick={() => handleCopy(entry.cookies, 'cookies')}
                                    className="grid h-6 w-6 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                                    title="Copy cookies"
                                  >
                                    <KeyRound className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                              <div className={`break-all font-mono text-[10px] text-muted-foreground ${isRevealed ? '' : 'blur-sm select-none'}`}>
                                {entry.cookies}
                              </div>
                            </div>
                            {/* User-Agent */}
                            {entry.userAgent && (
                              <div className="rounded-lg bg-muted/30 p-2">
                                <div className="mb-1 flex items-center justify-between">
                                  <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                                    <Fingerprint className="h-3 w-3" />
                                    User-Agent
                                  </span>
                                  <button
                                    onClick={() => handleCopy(entry.userAgent, 'User-Agent')}
                                    className="grid h-6 w-6 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
                                    title="Copy User-Agent"
                                  >
                                    <Fingerprint className="h-3 w-3" />
                                  </button>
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
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden rounded-xl border border-amber-200 bg-amber-50/30 dark:border-amber-800/50 dark:bg-amber-950/10"
                      >
                        <div className="space-y-3 p-3">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                            <Plus className="h-3 w-3" />
                            Add new bypass entry
                          </div>
                          <div>
                            <Label htmlFor="new-domain" className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Domain or URL</Label>
                            <Input
                              id="new-domain"
                              value={newDomain}
                              onChange={(e) => setNewDomain(e.target.value)}
                              placeholder="manga4life.com or https://manga4life.com/manga/..."
                              className="mt-1 h-8 text-xs"
                            />
                          </div>
                          <div>
                            <Label htmlFor="new-cookies" className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Cookie header</Label>
                            <Textarea
                              id="new-cookies"
                              value={newCookies}
                              onChange={(e) => setNewCookies(e.target.value)}
                              placeholder="cf_clearance=abc123; session_id=xyz; ..."
                              className="mt-1 min-h-[60px] font-mono text-[10px]"
                            />
                          </div>
                          <div>
                            <Label htmlFor="new-ua" className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">User-Agent (optional)</Label>
                            <Input
                              id="new-ua"
                              value={newUA}
                              onChange={(e) => setNewUA(e.target.value)}
                              placeholder={defaultUA()}
                              className="mt-1 h-8 font-mono text-[10px]"
                            />
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs"
                              onClick={() => {
                                setShowAddForm(false)
                                setNewDomain('')
                                setNewCookies('')
                                setNewUA('')
                              }}
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              className="h-8 gap-1 bg-amber-500 text-xs text-white hover:bg-amber-600"
                              onClick={handleAdd}
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Save entry
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-between gap-2 border-t border-border/40 bg-muted/20 p-4">
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1 text-xs"
                onClick={() => setShowAddForm((v) => !v)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add manually
              </Button>
              {entries.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  onClick={handleClearAll}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear all ({entries.length})
                </Button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function defaultUA() {
  return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
}

/** Try to extract cf_clearance value from a cookie string for the badge. */
function extractCfClearance(cookies: string): string | null {
  const m = cookies.match(/cf_clearance=([^;]+)/i)
  return m ? m[1] : null
}
