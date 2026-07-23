'use client'

import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { History, Trash2, ExternalLink, ImageOff, Clock, BookOpen, ArrowRight, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { useSession } from '@/lib/session'
import { timeAgo } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import type { MangaHistoryItem } from '@shared/types'

export function HistoryPanel() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const { setUrl, setManga, setParsing } = useSession()
  const { t } = useI18n()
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
      toast({ title: t('history.cleared') })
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
      toast({ title: t('history.loaded'), description: item.title })
    } catch (e: any) {
      setParsing(false, e.message)
      toast({ title: t('history.reloadFailed'), description: e.message, variant: 'destructive' })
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
    <div className="flex h-full flex-col rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-muted">
            <History className="h-4 w-4 text-foreground" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t('history.title')}</h3>
            <p className="text-[11px] text-muted-foreground">
              {search.trim() ? t('history.matches', { count: items.length, total: allItems.length }) : t('history.count', { count: allItems.length })}
            </p>
          </div>
        </div>
        {allItems.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => clearAll.mutate()}
            disabled={clearAll.isPending}
          >
            <Trash2 className="h-3.5 w-3.5" /> {t('history.clear')}
          </Button>
        )}
      </div>

      {/* Search bar — shown whenever there's at least one history item */}
      {allItems.length > 0 && (
        <div className="border-b border-border bg-muted/30 p-2.5">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('history.filterPlaceholder')}
              className="h-8 pl-8 pr-7 text-xs bg-background"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 grid h-4 w-4 place-items-center rounded-full bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground"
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
              <p className="text-xs font-medium text-muted-foreground">{t('history.noMatches', { search })}</p>
              <button
                onClick={() => setSearch('')}
                className="mt-2 text-[11px] text-rose-600 hover:underline dark:text-rose-400"
              >
                {t('history.clearSearch')}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((m) => (
                <li
                  key={m.id}
                  className="group relative"
                >
                  <div className="relative flex items-start gap-3 p-3 hover:bg-muted/50 transition-colors">
                    {/* Cover thumbnail */}
                    <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-muted">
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
                        className="block w-full text-left text-xs font-semibold text-foreground hover:text-foreground/80 transition-colors"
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
                        <Badge variant="outline" className="border-border text-[9px] text-muted-foreground">
                          <BookOpen className="h-2.5 w-2.5 me-0.5" />
                          {m.chapterCount} {t('history.chapterShort')}
                        </Badge>
                        <ArrowRight className="h-2.5 w-2.5 text-muted-foreground/60" />
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <a
                        href={m.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        title={t('history.openSource')}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        onClick={() => removeOne.mutate(m.id)}
                        className="rounded-md p-1 text-muted-foreground hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400"
                        title={t('history.remove')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

function EmptyHistoryState() {
  const { t } = useI18n()
  return (
    <div className="p-8 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-muted text-muted-foreground">
        <History className="h-6 w-6" />
      </div>
      <p className="text-xs font-medium text-foreground">{t('history.empty.title')}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {t('history.empty.desc')}
      </p>
    </div>
  )
}
