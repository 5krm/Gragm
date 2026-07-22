'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { History, Trash2, ExternalLink, ImageOff, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { useSession } from '@/lib/session'
import { timeAgo } from '@/lib/format'
import type { MangaHistoryItem } from '@shared/types'

export function HistoryPanel() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const { setUrl, setManga, setParsing } = useSession()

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

  const items = data?.items ?? []

  return (
    <div className="flex h-full flex-col rounded-2xl border border-rose-100 bg-white shadow-sm shadow-rose-100/40">
      <div className="flex items-center justify-between border-b border-slate-100 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600">
            <History className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Recent</h3>
            <p className="text-[11px] text-slate-500">{items.length} manga</p>
          </div>
        </div>
        {items.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1 text-xs text-slate-500 hover:text-rose-600"
            onClick={() => clearAll.mutate()}
            disabled={clearAll.isPending}
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </Button>
        )}
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="max-h-[24rem]">
          {isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              <ImageOff className="mx-auto mb-2 h-6 w-6 text-slate-300" />
              No history yet. Parsed manga will appear here.
            </div>
          ) : (
            <ul className="divide-y divide-slate-50">
              {items.map((m) => (
                <li key={m.id} className="group flex items-start gap-3 p-3 hover:bg-slate-50">
                  <div className="h-14 w-10 shrink-0 overflow-hidden rounded-md bg-slate-100">
                    {m.coverUrl ? (
                      <img
                        src={m.coverUrl}
                        alt={m.title}
                        className="h-full w-full object-cover"
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center text-slate-300">
                        <ImageOff className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <button
                      onClick={() => reload(m)}
                      className="block w-full text-left text-xs font-bold text-slate-800 hover:text-rose-700"
                    >
                      <span className="line-clamp-1">{m.title}</span>
                    </button>
                    <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-2.5 w-2.5" />
                      {timeAgo(m.lastAccessed)}
                    </div>
                    <div className="mt-1 flex items-center gap-1">
                      <Badge variant="outline" className="border-rose-100 text-[9px] text-rose-600">
                        {m.chapterCount} ch
                      </Badge>
                      {m.site && (
                        <Badge variant="outline" className="border-slate-100 text-[9px] text-slate-500">
                          {m.site}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <a
                      href={m.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Open source"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      onClick={() => removeOne.mutate(m.id)}
                      className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Remove"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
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
