'use client'

import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { History, Trash2, ExternalLink, ImageOff, Clock, BookOpen, ArrowRight, Search, X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { useSession } from '@/lib/session'
import { timeAgo } from '@/lib/format'
import { fadeUp } from '@/lib/motion'
import type { MangaHistoryItem } from '@shared/types'

export function HistoryPanel() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const { setUrl, setManga, setParsing } = useSession()
  const [search, setSearch] = useState('')

  const { data, isLoading } = useQuery<{ items: MangaHistoryItem[] }>({
    queryKey: ['history'],
    queryFn: async () => {
      const res = await fetch('/api/manga/history')
      return res.json()
    },
  })

  const clearAll = useMutation({
    mutationFn: async () => fetch('/api/manga/history', { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['history'] })
      toast({ title: 'History cleared' })
    },
  })

  const removeOne = useMutation({
    mutationFn: async (id: string) =>
      fetch(`/api/manga/history/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['history'] }),
  })

  const reload = async (item: MangaHistoryItem) => {
    setUrl(item.url)
    setManga(null)
    setParsing(true, null)
    try {
      const res = await fetch('/api/manga/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: item.url }),
      })
      const data = await res.json()
      if (!res.ok) {
        const msg = data?.detail || data?.error || 'Failed to parse'
        throw new Error(msg)
      }
      setManga(data)
      toast({ title: 'Loaded from history', description: item.title })
    } catch (e: any) {
      setParsing(false, e.message)
      toast({ title: 'Reload failed', description: e.message, variant: 'destructive' })
    } finally {
      setParsing(false)
    }
  }

  const allItems = data?.items ?? []

  // Filter items by search query
  const items = useMemo(() => {
    if (!search.trim()) return allItems
    const q = search.toLowerCase()
    return allItems.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.url.toLowerCase().includes(q) ||
        (m.site ?? '').toLowerCase().includes(q),
    )
  }, [allItems, search])

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/50 bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border/50 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
            <History className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Recent</h3>
            <p className="text-[11px] text-muted-foreground">
              {search.trim() ? `${items.length}/${allItems.length} matches` : `${allItems.length} manga`}
            </p>
          </div>
        </div>
        {allItems.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1 text-xs text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400"
            onClick={() => clearAll.mutate()}
            disabled={clearAll.isPending}
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </Button>
        )}
      </div>

      {/* Search bar — shown whenever there's at least one history item */}
      {allItems.length > 0 && (
        <div className="border-b border-border/30 bg-muted/20 p-2.5">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter history…"
              className="h-8 pl-8 pr-7 text-xs bg-background"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 grid h-4 w-4 place-items-center rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <ScrollArea className="min-h-0 flex-1">
        <div className="max-h-[24rem]">
          {isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : allItems.length === 0 ? (
            <EmptyHistoryState />
          ) : items.length === 0 ? (
            <div className="p-6 text-center">
              <div className="mx-auto mb-2 grid h-10 w-10 place-items-center rounded-xl bg-muted/40 text-muted-foreground/50">
                <Search className="h-5 w-5" />
              </div>
              <p className="text-xs font-medium text-muted-foreground">No matches for "{search}"</p>
              <button
                onClick={() => setSearch('')}
                className="mt-2 text-[11px] text-rose-600 hover:underline dark:text-rose-400"
              >
                Clear search
              </button>
            </div>
          ) : (
            <motion.ul layout className="divide-y divide-border/50">
              <AnimatePresence initial={false}>
                {items.map((m) => (
                  <motion.li
                    key={m.id}
                    layout
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="group relative overflow-hidden hover-lift"
                  >
                    {/* Hover gradient */}
                    <div className="absolute inset-0 bg-gradient-to-r from-rose-500/8 to-transparent opacity-0 transition-opacity group-hover:opacity-100 dark:from-rose-500/5" />
                    <div className="relative flex items-start gap-3 p-3 hover:bg-accent/50">
                      {/* Cover thumbnail */}
                      <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-gradient-to-br from-rose-100 to-muted dark:from-rose-950/30 dark:to-muted transition-transform group-hover:scale-105">
                        {m.coverUrl ? (
                           
                          <img
                            src={m.coverUrl}
                            alt={m.title}
                            className="h-full w-full object-cover"
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-muted-foreground">
                            <ImageOff className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <button
                          onClick={() => reload(m)}
                          className="block w-full text-left text-xs font-bold text-foreground hover:text-rose-700 dark:hover:text-rose-400 transition-colors"
                          title={m.title}
                        >
                          <span className="line-clamp-1">{m.title}</span>
                        </button>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                          <Clock className="h-2.5 w-2.5" />
                          <span>{timeAgo(m.lastAccessed)}</span>
                          {m.site && (
                            <Badge variant="outline" className="border-border text-[9px] text-muted-foreground ml-1">
                              {m.site}
                            </Badge>
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <Badge variant="outline" className="border-rose-200 dark:border-rose-800 text-[9px] text-rose-600 dark:text-rose-400">
                            <BookOpen className="h-2.5 w-2.5 mr-0.5" />
                            {m.chapterCount} ch
                          </Badge>
                          <ArrowRight className="h-2.5 w-2.5 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5 group-hover:text-rose-500 dark:group-hover:text-rose-400" />
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <a
                          href={m.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                          title="Open source"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          onClick={() => removeOne.mutate(m.id)}
                          className="rounded-md p-1 text-muted-foreground hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 dark:hover:text-rose-400"
                          title="Remove"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

function EmptyHistoryState() {
  return (
    <div className="p-8 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl bg-muted/50 text-muted-foreground/40">
        <History className="h-6 w-6" />
      </div>
      <p className="text-xs font-medium text-muted-foreground">No history yet</p>
      <p className="mt-1 text-[11px] text-muted-foreground/70">
        Parsed manga will appear here with cover thumbnails and chapter counts.
      </p>
    </div>
  )
}
