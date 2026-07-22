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
  BarChart3,
  TrendingUp,
  Clock,
  FileCheck2,
  Sparkles,
  PartyPopper,
  X,
  Info as InfoIcon,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { formatBytes, formatDuration, timeAgo } from '@/lib/format'
import { fadeUp, staggerContainer, scaleIn } from '@/lib/motion'
import type { DownloadItem } from '@shared/types'
import { useMemo, useState } from 'react'
import { useDownloadStore } from '@/lib/store'
import { DownloadDetailsDialog } from '@/components/manga/download-details-dialog'

export function DownloadsPanel() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const summary = useDownloadStore((s) => s.summary)
  const finishedAt = useDownloadStore((s) => s.finishedAt)

  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'size'>('recent')
  const [mangaFilter, setMangaFilter] = useState<string>('all')
  const [selectedItem, setSelectedItem] = useState<DownloadItem | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)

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
  const totalPages = items.reduce((s, d) => s + Number(d.imageCount || 0), 0)
  const avgDuration = items.length
    ? items.reduce((s, d) => s + Number(d.durationMs || 0), 0) / items.length
    : 0
  const avgSpeed = items.length
    ? items.reduce((s, d) => s + (Number(d.imageCount || 0) / (Number(d.durationMs || 1) / 1000)), 0) / items.length
    : 0

  // Unique manga titles for filter dropdown
  const mangaTitles = Array.from(new Set(items.map((d) => d.mangaTitle))).sort()

  // Filtered + sorted items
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

  // Show completion celebration when download finishes
  const justCompleted = summary && finishedAt && (Date.now() - finishedAt) < 5000

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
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

      {/* Completion celebration banner */}
      <AnimatePresence>
        {justCompleted && (
          <motion.div
            key="completion-banner"
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden border-b border-emerald-200/40 dark:border-emerald-800/40 bg-gradient-to-r from-emerald-50/60 via-rose-50/40 to-pink-50/30 dark:from-emerald-950/30 dark:via-rose-950/20 dark:to-pink-950/10 p-4"
          >
            {/* Shimmer overlay */}
            <div className="absolute inset-0 shimmer-bg" />
            <div className="relative flex items-center gap-3">
              <motion.div
                animate={{ rotate: [0, 15, -5, 10, 0], scale: [1, 1.1, 1, 1.05, 1] }}
                transition={{ duration: 1.5, ease: 'easeInOut' }}
                className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-500 text-white shadow-lg shadow-emerald-500/30"
              >
                <PartyPopper className="h-5 w-5" />
              </motion.div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  Download complete!
                  <motion.span
                    animate={{ scale: [1, 1.2, 1], opacity: [1, 0.7, 1] }}
                    transition={{ duration: 0.8, repeat: 3 }}
                  >
                    <Sparkles className="h-4 w-4 text-amber-500" />
                  </motion.span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {summary?.success} ok · {summary?.totalImages} images · {formatDuration(summary?.durationMs || 0)} · {summary?.avgSpeed?.toFixed(1)} img/s
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats dashboard */}
      {items.length > 0 && (
        <motion.div
          variants={staggerContainer(0.04, 0.02)}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-2 gap-px border-b border-border/40 bg-border/30"
        >
          <motion.div variants={fadeUp} className="flex items-center gap-2 bg-card p-2.5">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
              <BarChart3 className="h-3 w-3" />
            </span>
            <div className="min-w-0">
              <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Total size</div>
              <div className="text-xs font-bold text-foreground truncate">{formatBytes(totalSize)}</div>
            </div>
          </motion.div>
          <motion.div variants={fadeUp} className="flex items-center gap-2 bg-card p-2.5">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <FileCheck2 className="h-3 w-3" />
            </span>
            <div className="min-w-0">
              <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Pages</div>
              <div className="text-xs font-bold text-foreground truncate">{totalPages.toLocaleString()}</div>
            </div>
          </motion.div>
          <motion.div variants={fadeUp} className="flex items-center gap-2 bg-card p-2.5">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <Clock className="h-3 w-3" />
            </span>
            <div className="min-w-0">
              <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Avg time</div>
              <div className="text-xs font-bold text-foreground truncate">{formatDuration(avgDuration)}</div>
            </div>
          </motion.div>
          <motion.div variants={fadeUp} className="flex items-center gap-2 bg-card p-2.5">
            <span className="grid h-6 w-6 place-items-center rounded-md bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400">
              <TrendingUp className="h-3 w-3" />
            </span>
            <div className="min-w-0">
              <div className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Avg speed</div>
              <div className="text-xs font-bold text-foreground truncate">{avgSpeed > 0 ? `${avgSpeed.toFixed(1)} img/s` : '—'}</div>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Search & Filter bar — shown whenever there's at least one download */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border/30 bg-gradient-to-r from-muted/30 to-muted/10 p-3">
          <div className="relative flex-1 min-w-[120px]">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, chapter…"
              className="h-8 pl-8 pr-7 text-xs bg-background"
            />
            {search && (
              <button
                onClick={() => { setSearch(''); setMangaFilter('all') }}
                className="absolute right-2 top-1/2 -translate-y-1/2 grid h-4 w-4 place-items-center rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            )}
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
            <EmptyLibraryState hasSearch={search.trim().length > 0} />
          ) : (
            <motion.ul
              layout
              className="divide-y divide-border/10"
            >
              <AnimatePresence initial={false}>
                {filteredItems.map((d) => (
                  <DownloadCard
                    key={d.id}
                    d={d}
                    onDelete={() => removeOne.mutate(d.id)}
                    onOpenDetails={() => {
                      setSelectedItem(d)
                      setDetailsOpen(true)
                    }}
                  />
                ))}
              </AnimatePresence>
            </motion.ul>
          )}
        </div>
      </ScrollArea>
      <DownloadDetailsDialog
        item={selectedItem}
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        onDelete={(id) => removeOne.mutate(id)}
      />
    </div>
  )
}

function DownloadCard({ d, onDelete, onOpenDetails }: { d: DownloadItem; onDelete: () => void; onOpenDetails: () => void }) {
  const fmt = d.format || 'pdf'
  const fmtIcon =
    fmt === 'cbz' ? <FileArchive className="h-4 w-4" /> :
    fmt === 'zip' ? <Package className="h-4 w-4" /> :
    <FileText className="h-4 w-4" />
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
  const fmtAccent =
    fmt === 'cbz'
      ? 'from-violet-500/10 to-transparent'
      : fmt === 'zip'
        ? 'from-amber-500/10 to-transparent'
        : 'from-rose-500/10 to-transparent'

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="group relative overflow-hidden hover-lift"
    >
      {/* Subtle accent gradient on hover */}
      <div className={`absolute inset-0 bg-gradient-to-r ${fmtAccent} opacity-0 transition-opacity group-hover:opacity-100`} />
      <div className="relative flex items-center gap-3 p-3 transition-colors group-hover:bg-accent/30">
        {/* Cover thumbnail — prefers manga cover art, falls back to format icon.
            Clicking opens the details dialog. */}
        <button
          onClick={onOpenDetails}
          className="relative h-12 w-9 shrink-0 overflow-hidden rounded-md bg-gradient-to-br from-muted to-muted/60 dark:from-muted/40 dark:to-muted/20 transition-transform group-hover:scale-105 cursor-pointer"
          title="View details"
        >
          {d.coverUrl ? (
            <img
              src={d.coverUrl}
              alt={d.mangaTitle}
              className="h-full w-full object-cover"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none'
                const sib = (e.target as HTMLImageElement).nextElementSibling as HTMLElement | null
                if (sib) sib.style.display = 'grid'
              }}
            />
          ) : null}
          <div
            className={`absolute inset-0 grid place-items-center ${fmtColor} ${d.coverUrl ? 'hidden' : ''}`}
          >
            {fmtIcon}
          </div>
          {/* Format badge overlay */}
          <span className={`absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full text-[8px] font-black uppercase ring-1 ring-background ${
            fmt === 'cbz'
              ? 'bg-violet-500 text-white'
              : fmt === 'zip'
                ? 'bg-amber-500 text-white'
                : 'bg-rose-500 text-white'
          }`} title={fmt}>
            {fmt === 'cbz' ? 'C' : fmt === 'zip' ? 'Z' : 'P'}
          </span>
        </button>
        <button
          onClick={onOpenDetails}
          className="min-w-0 flex-1 text-left cursor-pointer"
          title="View details"
        >
          {/* Title with tooltip on hover — full text revealed via title attr */}
          <div className="truncate text-xs font-semibold text-foreground" title={`${d.mangaTitle} · Ch ${d.chapterNumber}`}>
            {d.mangaTitle}
            <span className="text-muted-foreground"> · Ch {d.chapterNumber}</span>
          </div>
          {/* Chapter title (truncated, smaller) */}
          {d.chapterTitle && d.chapterTitle !== `Chapter ${d.chapterNumber}` && (
            <div className="truncate text-[10px] text-muted-foreground/80" title={d.chapterTitle}>
              {d.chapterTitle}
            </div>
          )}
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted-foreground">
            <span className="font-semibold text-foreground">
              {formatBytes(d.fileSizeBytes)}
            </span>
            <span className="text-muted-foreground/50">·</span>
            <span>{d.imageCount}p</span>
            <span className="text-muted-foreground/50">·</span>
            <span>q{d.quality}</span>
            <span className="text-muted-foreground/50">·</span>
            <span>{formatDuration(d.durationMs)}</span>
            <span className="text-muted-foreground/50">·</span>
            <span>{timeAgo(d.createdAt)}</span>
            <Badge variant="outline" className={`text-[9px] uppercase ${fmtBadge}`}>
              {fmt}
            </Badge>
            {d.status !== 'completed' && (
              <Badge variant="outline" className="border-rose-200 text-[9px] text-rose-600 dark:border-rose-800 dark:text-rose-400">
                {d.status}
              </Badge>
            )}
          </div>
        </button>
        <div className="flex shrink-0 items-center gap-1">
          <motion.a
            href={`/api/downloads/${d.id}/file`}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="grid h-8 w-8 place-items-center rounded-md bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-950 dark:text-rose-400 dark:hover:bg-rose-800 transition-colors"
            title={`Download ${fmt.toUpperCase()}`}
          >
            <DownloadIcon className="h-3.5 w-3.5" />
          </motion.a>
          <button
            onClick={onOpenDetails}
            className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-violet-50 hover:text-violet-600 group-hover:opacity-100 dark:text-violet-400 dark:hover:bg-violet-950/50"
            title="View details"
          >
            <InfoIcon className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onDelete}
            className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:text-rose-400 dark:opacity-100"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.li>
  )
}

function EmptyLibraryState({ hasSearch }: { hasSearch: boolean }) {
  return (
    <div className="p-8 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl bg-muted/50 text-muted-foreground/40">
        <FileText className="h-6 w-6" />
      </div>
      <p className="text-xs font-medium text-muted-foreground">
        {hasSearch ? 'No results match your search.' : 'No downloads yet'}
      </p>
      {!hasSearch && (
        <p className="mt-1 text-[11px] text-muted-foreground/70">
          Completed chapter downloads will appear here with format badges and size info.
        </p>
      )}
    </div>
  )
}
