'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  FileText,
  FileArchive,
  Package,
  Trash2,
  Download as DownloadIcon,
  HardDriveDownload,
  RefreshCw,
  Search,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { formatBytes, formatDuration, timeAgo } from '@/lib/format'
import type { DownloadItem } from '@shared/types'
import { useMemo, useState } from 'react'

export function DownloadsPanel() {
  const qc = useQueryClient()
  const { toast } = useToast()

  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'size'>('recent')
  const [mangaFilter, setMangaFilter] = useState<string>('all')

  const { data, isLoading, refetch, isFetching } = useQuery<{ items: DownloadItem[] }>({
    queryKey: ['downloads'],
    queryFn: async () => {
      const res = await fetch('/api/downloads')
      return res.json()
    },
    refetchInterval: 4000,
  })

  const clearAll = useMutation({
    mutationFn: async () => fetch('/api/downloads', { method: 'DELETE' }),
    onSuccess: async (r) => {
      const j = await r.json().catch(() => ({}))
      qc.invalidateQueries({ queryKey: ['downloads'] })
      toast({ title: `Cleared ${j.deleted ?? 0} download(s)` })
    },
  })

  const removeOne = useMutation({
    mutationFn: async (id: string) =>
      fetch(`/api/downloads/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['downloads'] }),
  })

  const items = data?.items ?? []
  const totalSize = items.reduce((s, d) => s + Number(d.fileSizeBytes || 0), 0)

  // Unique manga titles for filter dropdown
  const mangaTitles = Array.from(new Set(items.map((d) => d.mangaTitle))).sort()

  // Filtered + sorted items (computed inline)
  let filteredItems = items
  if (search.trim()) {
    const q = search.toLowerCase()
    filteredItems = filteredItems.filter(
      (d) =>
        d.mangaTitle.toLowerCase().includes(q) ||
        d.chapterTitle.toLowerCase().includes(q) ||
        String(d.chapterNumber).includes(q) ||
        d.mangaUrl.toLowerCase().includes(q),
    )
  }
  if (mangaFilter !== 'all') {
    filteredItems = filteredItems.filter((d) => d.mangaTitle === mangaFilter)
  }
  if (sortBy === 'recent') {
    filteredItems = [...filteredItems].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  } else if (sortBy === 'name') {
    filteredItems = [...filteredItems].sort((a, b) => a.chapterTitle.localeCompare(b.chapterTitle))
  } else if (sortBy === 'size') {
    filteredItems = [...filteredItems].sort(
      (a, b) => Number(b.fileSizeBytes) - Number(a.fileSizeBytes),
    )
  }

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/50 bg-card shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/40 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <HardDriveDownload className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Library</h3>
            <p className="text-[11px] text-muted-foreground">
              {filteredItems.length} file(s) · {formatBytes(totalSize)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0 text-muted-foreground"
            onClick={() => refetch()}
            title="Refresh"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
          {items.length > 0 && (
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
      </div>

      {/* Search & Filter bar */}
      {items.length > 3 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border/30 bg-muted/30 p-3">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, chapter…"
              className="h-8 pl-8 text-xs bg-background"
            />
          </div>
          {mangaTitles.length > 1 && (
            <Select value={mangaFilter} onValueChange={setMangaFilter}>
              <SelectTrigger className="h-8 w-[140px] text-xs">
                <SelectValue placeholder="All manga" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All manga</SelectItem>
                {mangaTitles.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
            <SelectTrigger className="h-8 w-[100px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Recent</SelectItem>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="size">Size</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <ScrollArea className="min-h-0 flex-1">
        <div className="max-h-[26rem]">
          {isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              <FileText className="mx-auto mb-2 h-6 w-6 text-muted-foreground/30" />
              {search ? 'No results match your search.' : 'No downloads yet. Completed chapters will land here.'}
            </div>
          ) : (
            <motion.ul
              layout
              className="divide-y divide-border/10"
            >
              <AnimatePresence initial={false}>
                {filteredItems.map((d) => {
                  const fmt = d.format || 'pdf'
                  const fmtIcon =
                    fmt === 'cbz' ? (
                      <FileArchive className="h-4 w-4" />
                    ) : fmt === 'zip' ? (
                      <Package className="h-4 w-4" />
                    ) : (
                      <FileText className="h-4 w-4" />
                    )
                  const fmtColor =
                    fmt === 'cbz'
                      ? 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400'
                      : fmt === 'zip'
                        ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
                        : 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
                  const fmtBadge =
                    fmt === 'cbz'
                      ? 'border-violet-200 text-violet-600 dark:border-violet-800 dark:text-violet-400'
                      : fmt === 'zip'
                        ? 'border-amber-200 text-amber-600 dark:border-amber-800 dark:text-amber-400'
                        : 'border-rose-200 text-rose-600 dark:border-rose-800 dark:text-rose-400'
                  return (
                    <motion.li
                      key={d.id}
                      layout
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      whileHover={{ y: -2, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }}
                      className="group flex items-center gap-3 p-3 transition-colors hover:bg-accent/50"
                    >
                      <div className={`grid h-10 w-9 shrink-0 place-items-center rounded-md ${fmtColor}`}>
                        {fmtIcon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-foreground">
                          {d.mangaTitle}{' '}
                          <span className="text-muted-foreground">· Ch {d.chapterNumber}</span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
                          <span className="font-medium text-foreground">
                            {formatBytes(d.fileSizeBytes)}
                          </span>
                          <span>· {d.imageCount} pages</span>
                          <span>· q{d.quality}</span>
                          <span>· {formatDuration(d.durationMs)}</span>
                          <span>· {timeAgo(d.createdAt)}</span>
                          <Badge variant="outline" className={`text-[9px] uppercase ${fmtBadge}`}>
                            {fmt}
                          </Badge>
                          {d.status !== 'completed' && (
                            <Badge variant="outline" className="border-rose-200 text-[9px] text-rose-600 dark:border-rose-800 dark:text-rose-400">
                              {d.status}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <a
                          href={`/api/downloads/${d.id}/file`}
                          className="grid h-8 w-8 place-items-center rounded-md bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-950 dark:text-rose-400 dark:hover:bg-rose-800"
                          title={`Download ${fmt.toUpperCase()}`}
                        >
                          <DownloadIcon className="h-3.5 w-3.5" />
                        </a>
                        <button
                          onClick={() => removeOne.mutate(d.id)}
                          className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:text-rose-400 dark:opacity-100"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </motion.li>
                  )
                })}
              </AnimatePresence>
            </motion.ul>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
