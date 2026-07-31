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
  ChevronDown,
  ChevronRight,
  Layers,
  List,
  RotateCw,
  FolderDown,
  Zap,
  Hash,
  ArrowDownFromLine,
  PackageOpen,
  CheckSquare2,
  Square,
  Archive,
  FolderArchive,
  Columns3,
  Album,
  BookOpen,
  Images,
} from 'lucide-react'
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from 'framer-motion'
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
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useToast } from '@/hooks/use-toast'
import { formatBytes, formatDuration, timeAgo } from '@/lib/format'
import { EASE_OUT } from '@/lib/motion'
import type { DownloadItem } from '@shared/types'
import { useMemo, useState, useEffect, useRef, useCallback } from 'react'
import { useDownloadStore } from '@/lib/store'
import { useI18n } from '@/lib/i18n'
import { DownloadDetailsDialog } from '@/components/manga/download-details-dialog'
import { PagePreviewDialog } from '@/components/manga/page-preview-dialog'

/* ------------------------------------------------------------------ */
/*  Animated Counter — springs a numeric value from 0 → target        */
/* ------------------------------------------------------------------ */
function AnimatedCounter({ value, formatter, className }: {
  value: number
  formatter?: (v: number) => string
  className?: string
}) {
  const mv = useMotionValue(0)
  const displayed = useTransform(mv, (v) => (formatter ? formatter(v) : Math.round(v).toLocaleString()))
  const [text, setText] = useState(formatter ? formatter(0) : '0')

  useEffect(() => {
    const controls = animate(mv, value, {
      duration: 0.6,
      ease: EASE_OUT,
    })
    const unsub = displayed.on('change', (v) => setText(v))
    return () => { controls.stop(); unsub() }
  }, [value, mv, displayed, formatter])

  return <span className={className}>{text}</span>
}

/* ------------------------------------------------------------------ */
/*  Sparkline mini bar — thin gradient progress bar                   */
/* ------------------------------------------------------------------ */
function SparklineBar({ value, max, color }: { value: number; max: number; color: 'rose' | 'emerald' | 'amber' | 'violet' }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0
  const barColors = {
    rose: 'bg-rose-500',
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    violet: 'bg-violet-500',
  }
  return (
    <div className="h-1 w-full rounded-full bg-muted/60 overflow-hidden">
      <div
        className={`h-full rounded-full ${barColors[color]}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Format helpers — enhanced with icon mapping and border colors      */
/* ------------------------------------------------------------------ */
function fmtIcon(fmt?: string) {
  if (fmt === 'cbz') return <Archive className="h-3 w-3" />
  if (fmt === 'zip') return <Package className="h-3 w-3" />
  if (fmt === 'batch_zip') return <Layers className="h-3 w-3" />
  return <BookOpen className="h-3 w-3" />
}

function fmtFullIcon(fmt?: string, size: number = 4) {
  if (fmt === 'cbz') return <Archive className={`h-${size} w-${size}`} />
  if (fmt === 'zip') return <Package className={`h-${size} w-${size}`} />
  if (fmt === 'batch_zip') return <Layers className={`h-${size} w-${size}`} />
  return <BookOpen className={`h-${size} w-${size}`} />
}

function fmtColor(fmt?: string) {
  if (fmt === 'cbz') return 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
  if (fmt === 'zip') return 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
  if (fmt === 'batch_zip') return 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400'
  return 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
}

function fmtBadgeColor(fmt?: string) {
  if (fmt === 'cbz') return 'border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40'
  if (fmt === 'zip') return 'border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
  if (fmt === 'batch_zip') return 'border border-violet-200 dark:border-violet-800 text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/40'
  return 'border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40'
}

/** Left border color classes for format type */
function fmtBorderColor(fmt?: string) {
  if (fmt === 'cbz') return 'border-l-amber-400 dark:border-l-amber-500'
  if (fmt === 'zip') return 'border-l-emerald-400 dark:border-l-emerald-500'
  if (fmt === 'batch_zip') return 'border-l-violet-400 dark:border-l-violet-500'
  return 'border-l-rose-400 dark:border-l-rose-500'
}

/** Accent solid tint (kept for reference) */
function fmtAccent(fmt?: string) {
  if (fmt === 'cbz') return 'bg-amber-500/10'
  if (fmt === 'zip') return 'bg-emerald-500/10'
  if (fmt === 'batch_zip') return 'bg-violet-500/10'
  return 'bg-rose-500/10'
}

function fmtSolid(fmt?: string) {
  if (fmt === 'cbz') return 'bg-amber-500 text-white'
  if (fmt === 'zip') return 'bg-emerald-500 text-white'
  if (fmt === 'batch_zip') return 'bg-violet-500 text-white'
  return 'bg-rose-500 text-white'
}

function fmtLetter(fmt?: string) {
  if (fmt === 'cbz') return 'C'
  if (fmt === 'zip') return 'Z'
  if (fmt === 'batch_zip') return 'B'
  return 'P'
}

/** Color name for format, used for sparkline bars etc */
function fmtColorName(fmt?: string): 'rose' | 'amber' | 'emerald' | 'violet' {
  if (fmt === 'cbz') return 'amber'
  if (fmt === 'zip') return 'emerald'
  if (fmt === 'batch_zip') return 'violet'
  return 'rose'
}

/** Chapter badge color classes */
function fmtChapterBadgeColor(fmt?: string) {
  if (fmt === 'cbz') return 'bg-amber-100 text-amber-700 ring-amber-200/60 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/40'
  if (fmt === 'zip') return 'bg-emerald-100 text-emerald-700 ring-emerald-200/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/40'
  if (fmt === 'batch_zip') return 'bg-violet-100 text-violet-700 ring-violet-200/60 dark:bg-violet-950/50 dark:text-violet-300 dark:ring-violet-800/40'
  return 'bg-rose-100 text-rose-700 ring-rose-200/60 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800/40'
}

/* ------------------------------------------------------------------ */
/*  FormatBadge — color-coded badge with icon and hover effect         */
/* ------------------------------------------------------------------ */
function FormatBadge({ fmt }: { fmt: string }) {
  const { t } = useI18n()
  const label = fmt === 'batch_zip' ? t('library.batch') : fmt.toUpperCase()
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase cursor-default select-none ${fmtBadgeColor(fmt)}`}
    >
      {fmtIcon(fmt)}
      {label}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/*  ChapterBadge — prominent colored circle with chapter number        */
/* ------------------------------------------------------------------ */
function ChapterBadge({ chapterNumber, fmt }: { chapterNumber: number; fmt: string }) {
  const { t } = useI18n()
  return (
    <span className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ring-1 ${fmtChapterBadgeColor(fmt)}`}>
      {t('library.chapterBadge', { n: chapterNumber })}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/*  FileSizeBar — colored bar that fills based on size vs average      */
/* ------------------------------------------------------------------ */
function FileSizeBar({ sizeBytes, avgSize }: { sizeBytes: number; avgSize: number }) {
  const pct = avgSize > 0 ? Math.min((sizeBytes / avgSize) * 50, 100) : 0 // 50% = average, capped at 100%
  const fmt = 'rose' // default, we'll use the item's format in context
  return (
    <div className="h-0.5 w-16 rounded-full bg-muted/40 overflow-hidden">
      <div
        className="h-full rounded-full bg-rose-500"
        style={{ width: `${Math.max(pct, 8)}%` }}
      />
    </div>
  )
}

function FileSizeBarColored({ sizeBytes, avgSize, fmt }: { sizeBytes: number; avgSize: number; fmt: string }) {
  const pct = avgSize > 0 ? Math.min((sizeBytes / avgSize) * 50, 100) : 0
  const barColors = {
    rose: 'bg-rose-500',
    amber: 'bg-amber-500',
    emerald: 'bg-emerald-500',
    violet: 'bg-violet-500',
  }
  const colorName = fmtColorName(fmt)
  return (
    <div className="h-0.5 w-16 rounded-full bg-muted/40 overflow-hidden">
      <div
        className={`h-full rounded-full ${barColors[colorName]}`}
        style={{ width: `${Math.max(pct, 8)}%` }}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Main component                                                     */
/* ------------------------------------------------------------------ */
export function DownloadsPanel() {
  const qc = useQueryClient()
  const { toast } = useToast()
  const { t } = useI18n()
  const summary = useDownloadStore((s) => s.summary)
  const finishedAt = useDownloadStore((s) => s.finishedAt)

  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'size' | 'oldest' | 'fastest' | 'chapters'>('recent')
  const [mangaFilter, setMangaFilter] = useState<string>('all')
  const [selectedItem, setSelectedItem] = useState<DownloadItem | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [viewMode, setViewMode] = useState<'flat' | 'grouped'>('flat')
  const [showAll, setShowAll] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [batchMode, setBatchMode] = useState(false)

  const isDownloading = useDownloadStore((s) => s.isDownloading)
  const { data, isLoading, refetch, isFetching } = useQuery<{ items: DownloadItem[] }>({
    queryKey: ['downloads'],
    queryFn: async () => {
      const res = await fetch('/api/downloads')
      return res.json()
    },
    // Poll fast while downloading, otherwise infrequent
    refetchInterval: isDownloading ? 3000 : 30000,
  })

  const clearAll = useMutation({
    mutationFn: async () => fetch('/api/downloads', { method: 'DELETE' }),
    onSuccess: async (r) => {
      const j = await r.json().catch(() => ({}))
      qc.invalidateQueries({ queryKey: ['downloads'] })
      toast({ title: t('library.cleared', { count: j.deleted ?? 0 }) })
    },
  })

  const removeOne = useMutation({
    mutationFn: async (id: string) =>
      fetch(`/api/downloads/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['downloads'] }),
  })

  const removeSelected = useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.all(ids.map(id => fetch(`/api/downloads/${id}`, { method: 'DELETE' })))
      return results
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['downloads'] })
      setSelectedIds(new Set())
      setBatchMode(false)
      toast({ title: t('library.deletedCount', { count: selectedIds.size }) })
    },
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

  // Average file size for the size-relative progress bar
  const avgFileSize = items.length
    ? items.reduce((s, d) => s + Number(d.fileSizeBytes || 0), 0) / items.length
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
  } else if (sortBy === 'oldest') {
    filteredItems = [...filteredItems].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    )
  } else if (sortBy === 'name') {
    filteredItems = [...filteredItems].sort((a, b) => a.chapterTitle.localeCompare(b.chapterTitle))
  } else if (sortBy === 'size') {
    filteredItems = [...filteredItems].sort(
      (a, b) => Number(b.fileSizeBytes) - Number(a.fileSizeBytes),
    )
  } else if (sortBy === 'fastest') {
    filteredItems = [...filteredItems].sort(
      (a, b) => Number(a.durationMs) - Number(b.durationMs),
    )
  } else if (sortBy === 'chapters') {
    filteredItems = [...filteredItems].sort(
      (a, b) => Number(b.chapterNumber) - Number(a.chapterNumber),
    )
  }

  // Group by manga title for grouped view
  const groupedItems = useMemo(() => {
    const groups: Record<string, DownloadItem[]> = {}
    for (const d of filteredItems) {
      const key = d.mangaTitle
      if (!groups[key]) groups[key] = []
      groups[key].push(d)
    }
    return Object.entries(groups).sort((a, b) => b[1].length - a[1].length)
  }, [filteredItems])

  // Pagination: show max 10 by default
  const MAX_DEFAULT = 10
  const displayItems = showAll ? filteredItems : filteredItems.slice(0, MAX_DEFAULT)
  const hasMore = filteredItems.length > MAX_DEFAULT

  // Show completion celebration when download finishes
  const justCompleted = summary && finishedAt && (Date.now() - finishedAt) < 5000

  // Compute max values for sparkline bars
  const maxFileSize = Math.max(...items.map((d) => Number(d.fileSizeBytes || 0)), 1)
  const maxPages = Math.max(...items.map((d) => Number(d.imageCount || 0)), 1)
  const maxDuration = Math.max(...items.map((d) => Number(d.durationMs || 0)), 1)

  // Batch download all as ZIP (opens download links)
  const downloadAllAsZip = useCallback(() => {
    for (const d of filteredItems) {
      window.open(`/api/downloads/${d.id}/file`, '_blank')
    }
    toast({ title: t('library.downloadingFiles', { count: filteredItems.length }) })
  }, [filteredItems, toast, t])

  // Toggle batch selection
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const toggleSelectAll = useCallback(() => {
    if (selectedIds.size === displayItems.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(displayItems.map(d => d.id)))
    }
  }, [displayItems, selectedIds])

  // Sort option metadata for better UI
  const sortOptions: { value: string; labelKey: string; icon: React.ReactNode }[] = [
    { value: 'recent', labelKey: 'library.sort.recent', icon: <Clock className="h-3 w-3" /> },
    { value: 'size', labelKey: 'library.sort.sizeDesc', icon: <BarChart3 className="h-3 w-3" /> },
    { value: 'chapters', labelKey: 'library.sort.chaptersDesc', icon: <Hash className="h-3 w-3" /> },
    { value: 'name', labelKey: 'library.sort.name', icon: <List className="h-3 w-3" /> },
    { value: 'oldest', labelKey: 'library.sort.oldest', icon: <ArrowDownFromLine className="h-3 w-3" /> },
    { value: 'fastest', labelKey: 'library.sort.fastest', icon: <Zap className="h-3 w-3" /> },
  ]

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/50 bg-card shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/40 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
            <HardDriveDownload className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">{t('library.title')}</h3>
            <p className="text-[11px] text-muted-foreground">
              {t('library.fileCount', { count: filteredItems.length, size: formatBytes(totalSize) })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {/* Batch mode toggle */}
          {items.length > 0 && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="sm"
                    variant="ghost"
                    className={`h-8 w-8 p-0 ${batchMode ? 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/50' : 'text-muted-foreground'}`}
                    onClick={() => { setBatchMode(!batchMode); if (batchMode) setSelectedIds(new Set()) }}
                  >
                    <CheckSquare2 className="h-3.5 w-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  {batchMode ? t('library.batch.exit') : t('library.batch.select')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          {/* View mode toggle */}
          {items.length > 0 && (
            <div className="flex items-center rounded-md border border-border/50 bg-muted/30 p-0.5 gap-0.5">
              <button
                onClick={() => setViewMode('flat')}
                className={`grid h-6 w-6 place-items-center rounded-md text-[10px] transition-colors ${
                  viewMode === 'flat'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-400'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title={t('library.flatList')}
              >
                <List className="h-3 w-3" />
              </button>
              <button
                onClick={() => setViewMode('grouped')}
                className={`grid h-6 w-6 place-items-center rounded-md text-[10px] transition-colors ${
                  viewMode === 'grouped'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-400'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title={t('library.groupedByManga')}
              >
                <Layers className="h-3 w-3" />
              </button>
            </div>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0 text-muted-foreground"
            onClick={() => refetch()}
            title={t('library.refresh')}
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
              <Trash2 className="h-3.5 w-3.5" /> {t('common.clear')}
            </Button>
          )}
        </div>
      </div>

      {/* Batch actions bar */}
      <AnimatePresence>
        {batchMode && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="border-b border-border/40 bg-rose-50/50 dark:bg-rose-950/30 overflow-hidden"
          >
            <div className="flex items-center gap-2 px-4 py-2.5">
              <Button
                size="sm"
                variant="ghost"
                className="h-7 gap-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                onClick={toggleSelectAll}
              >
                {selectedIds.size === displayItems.length ? (
                  <CheckSquare2 className="h-3 w-3 text-rose-500" />
                ) : (
                  <Square className="h-3 w-3" />
                )}
                {selectedIds.size === displayItems.length ? t('library.deselectAll') : t('library.selectAll')}
              </Button>
              <span className="text-[11px] text-muted-foreground font-mono tabular-nums">
                {t('library.selectedCount', { count: selectedIds.size })}
              </span>
              {selectedIds.size > 0 && (
                <>
                  <Button
                    size="sm"
                    className="h-7 gap-1.5 text-[11px] bg-rose-500 dark:bg-rose-600 text-white hover:bg-rose-600 dark:hover:bg-rose-700"
                    onClick={() => removeSelected.mutate(Array.from(selectedIds))}
                    disabled={removeSelected.isPending}
                  >
                    <Trash2 className="h-3 w-3" /> {t('library.deleteSelected')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1.5 text-[11px] border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/40"
                    onClick={downloadAllAsZip}
                  >
                    <Archive className="h-3 w-3" /> {t('library.downloadAllZip')}
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Completion celebration banner */}
      <AnimatePresence>
        {justCompleted && (
          <motion.div
            key="completion-banner"
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="relative overflow-hidden border-b border-emerald-200/40 dark:border-emerald-800/40 bg-emerald-50/60 dark:bg-emerald-950/30 p-4"
          >
            <div className="relative flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500 text-white">
                <PartyPopper className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  {t('progress.completed')}
                  <Sparkles className="h-4 w-4 text-amber-500" />
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('library.summary', { ok: summary?.success ?? 0, images: summary?.totalImages ?? 0, duration: formatDuration(summary?.durationMs || 0), speed: summary?.avgSpeed?.toFixed(1) ?? '0' })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Enhanced Stats dashboard — 2x2 grid with colored backgrounds */}
      {items.length > 0 && (
        <div
          className="grid grid-cols-2 gap-3 border-b border-border/40 p-4 bg-muted/20"
        >
          <div className="rounded-xl border border-border bg-card p-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
                <Hash className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">{t('library.stats.downloads')}</div>
                <AnimatedCounter
                  value={items.length}
                  className="text-sm font-bold text-foreground"
                />
                <SparklineBar value={items.length} max={Math.max(items.length * 2, 1)} color="rose" />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
                <FileCheck2 className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">{t('common.pages')}</div>
                <AnimatedCounter
                  value={totalPages}
                  className="text-sm font-bold text-foreground"
                />
                <SparklineBar value={totalPages} max={maxPages * items.length} color="emerald" />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
                <BarChart3 className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">{t('library.stats.totalSize')}</div>
                <AnimatedCounter
                  value={totalSize}
                  formatter={(v) => formatBytes(v)}
                  className="text-sm font-bold text-foreground"
                />
                <SparklineBar value={totalSize} max={maxFileSize * items.length} color="amber" />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400">
                <TrendingUp className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">{t('library.stats.avgSpeed')}</div>
                <AnimatedCounter
                  value={avgSpeed}
                  formatter={(v) => v > 0 ? t('library.imgSpeed', { value: v.toFixed(1) }) : '—'}
                  className="text-sm font-bold text-foreground"
                />
                <SparklineBar value={avgSpeed} max={Math.max(avgSpeed * 2, 1)} color="violet" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter bar — enhanced with sort selector */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border/30 bg-muted/30 p-3">
          <div className="relative flex-1 min-w-[120px]">
            <Search className="absolute start-2.5 top-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('library.searchByTitle')}
              className="h-8 ps-8 pe-7 text-xs bg-background"
            />
            {search && (
              <button
                onClick={() => { setSearch(''); setMangaFilter('all') }}
                className="absolute end-2 top-1/2 -translate-y-1/2 grid h-4 w-4 place-items-center rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            )}
          </div>
          {mangaTitles.length > 1 && (
            <Select value={mangaFilter} onValueChange={setMangaFilter}>
              <SelectTrigger className="h-8 w-[140px] text-xs">
                <SelectValue placeholder={t('library.allManga')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('library.allManga')}</SelectItem>
                {mangaTitles.map((title) => (
                  <SelectItem key={title} value={title}>{title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {/* Enhanced sort selector with icon indicators */}
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
            <SelectTrigger className="h-8 w-[130px] text-xs">
              <div className="flex items-center gap-1">
                {sortOptions.find(o => o.value === sortBy)?.icon}
                <SelectValue />
              </div>
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  <span className="flex items-center gap-1.5">
                    {opt.icon}
                    {t(opt.labelKey)}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <ScrollArea className="min-h-0 flex-1">
        <div className="max-h-[26rem]">
          {isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <EmptyLibraryState hasSearch={search.trim().length > 0} />
          ) : viewMode === 'grouped' ? (
            /* ---------- GROUPED VIEW ---------- */
            <GroupedView
              groups={groupedItems}
              removeOne={removeOne}
              setSelectedItem={setSelectedItem}
              setDetailsOpen={setDetailsOpen}
              setPreviewOpen={setPreviewOpen}
              maxDefault={MAX_DEFAULT}
              showAll={showAll}
              setShowAll={setShowAll}
              totalCount={filteredItems.length}
              batchMode={batchMode}
              selectedIds={selectedIds}
              toggleSelect={toggleSelect}
              avgFileSize={avgFileSize}
            />
          ) : (
            /* ---------- FLAT LIST VIEW ---------- */
            <ul className="divide-y divide-border/10">
              {displayItems.map((d) => (
                <DownloadCard
                  key={d.id}
                  d={d}
                  onDelete={() => removeOne.mutate(d.id)}
                  onOpenDetails={() => {
                    setSelectedItem(d)
                    setDetailsOpen(true)
                  }}
                  onOpenPreview={() => {
                    setSelectedItem(d)
                    setPreviewOpen(true)
                  }}
                  batchMode={batchMode}
                  selected={selectedIds.has(d.id)}
                  toggleSelect={toggleSelect}
                  avgFileSize={avgFileSize}
                />
              ))}
            </ul>
          )}
          {/* Show more / Show all pagination */}
          {viewMode === 'flat' && hasMore && !showAll && (
            <div className="flex items-center justify-center p-3 border-t border-border/20">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:text-rose-300 dark:hover:bg-rose-950/50"
                onClick={() => setShowAll(true)}
              >
                <ChevronDown className="h-3.5 w-3.5" />
                {t('library.showAll', { count: filteredItems.length })}
              </Button>
            </div>
          )}
          {viewMode === 'flat' && showAll && hasMore && (
            <div className="flex items-center justify-center p-3 border-t border-border/20">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setShowAll(false)}
              >
                <ChevronRight className="h-3.5 w-3.5 rotate-90" />
                {t('library.showFirst', { count: MAX_DEFAULT })}
              </Button>
            </div>
          )}
        </div>
      </ScrollArea>
      <DownloadDetailsDialog
        item={selectedItem}
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        onDelete={(id) => removeOne.mutate(id)}
        onOpenPreview={(it) => {
          setSelectedItem(it)
          setPreviewOpen(true)
        }}
      />
      <PagePreviewDialog
        item={selectedItem}
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Grouped View — enhanced with bigger headers, animations, badges     */
/* ------------------------------------------------------------------ */
function GroupedView({
  groups,
  removeOne,
  setSelectedItem,
  setDetailsOpen,
  setPreviewOpen,
  maxDefault,
  showAll,
  setShowAll,
  totalCount,
  batchMode,
  selectedIds,
  toggleSelect,
  avgFileSize,
}: {
  groups: [string, DownloadItem[]][]
  removeOne: { mutate: (id: string) => void }
  setSelectedItem: (d: DownloadItem) => void
  setDetailsOpen: (v: boolean) => void
  setPreviewOpen: (v: boolean) => void
  maxDefault: number
  showAll: boolean
  setShowAll: (v: boolean) => void
  totalCount: number
  batchMode: boolean
  selectedIds: Set<string>
  toggleSelect: (id: string) => void
  avgFileSize: number
}) {
  // Default: open first group, rest collapsed — lazy initializer
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    if (groups.length > 0) {
      return { [groups[0][0]]: true }
    }
    return {}
  })
  const { toast } = useToast()
  const { t } = useI18n()

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }))
  }

  // Batch download all chapters in a group as ZIP
  const batchDownload = useCallback((groupItems: DownloadItem[]) => {
    for (const d of groupItems) {
      window.open(`/api/downloads/${d.id}/file`, '_blank')
    }
    toast({ title: t('library.downloadingFiles', { count: groupItems.length }) })
  }, [toast, t])

  const displayedGroupCount = showAll ? groups.length : Math.min(groups.length, 5)

  return (
    <div className="divide-y divide-border/10">
      {groups.slice(0, displayedGroupCount).map(([mangaTitle, groupItems]) => {
          const isOpen = openGroups[mangaTitle] ?? false
          const totalGroupSize = groupItems.reduce((s, d) => s + Number(d.fileSizeBytes || 0), 0)
          const totalGroupPages = groupItems.reduce((s, d) => s + Number(d.imageCount || 0), 0)
          const coverUrl = groupItems.find((d) => d.coverUrl)?.coverUrl
          const primaryFormat = groupItems[0]?.format || 'pdf'
          const formatCount = new Map<string, number>()
          for (const d of groupItems) {
            const f = d.format || 'pdf'
            formatCount.set(f, (formatCount.get(f) || 0) + 1)
          }

          return (
            <Collapsible key={mangaTitle} open={isOpen} onOpenChange={() => toggleGroup(mangaTitle)}>
              {/* Group header */}
              <div className="group relative">
                <CollapsibleTrigger asChild>
                  <button className="relative flex w-full items-center gap-3 p-3 transition-colors hover:bg-accent/30 text-start cursor-pointer">
                    {/* Expand/collapse chevron */}
                    <span
                      className={`grid h-5 w-5 place-items-center rounded-md text-muted-foreground transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>

                    {/* Cover thumbnail */}
                    <div className="relative h-12 w-9 shrink-0 overflow-hidden rounded-lg bg-muted ring-1 ring-border/40">
                      {coverUrl ? (
                        <img
                          src={coverUrl}
                          alt={mangaTitle}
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
                      <div className={`absolute inset-0 grid place-items-center ${fmtColor(primaryFormat)} ${coverUrl ? 'hidden' : ''}`}>
                        {fmtIcon(primaryFormat)}
                      </div>
                    </div>

                    {/* Title & stats — bigger, bolder */}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-foreground">{mangaTitle}</div>
                      <div className="mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        {/* Count badge */}
                        <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold ${fmtBadgeColor(primaryFormat)}`}>
                          {t('library.chapterCount', { count: groupItems.length })}
                        </span>
                        <span>·</span>
                        <span className="font-semibold">{formatBytes(totalGroupSize)}</span>
                        <span>·</span>
                        <span>{totalGroupPages}p</span>
                        {/* Format breakdown badges */}
                        {Array.from(formatCount.entries()).map(([fmt, count]) => (
                          <FormatBadge key={fmt} fmt={fmt} />
                        ))}
                      </div>
                    </div>

                    {/* Download all button per group */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1 text-[10px] text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50 shrink-0"
                      onClick={(e) => { e.stopPropagation(); batchDownload(groupItems) }}
                      title={t('library.downloadAllChaptersTitle')}
                    >
                      <FolderDown className="h-3 w-3" />
                      {t('library.downloadAll')}
                    </Button>
                  </button>
                </CollapsibleTrigger>
              </div>

              {/* Collapsible content: chapter cards with expand/collapse animation */}
              <CollapsibleContent forceMount>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: EASE_OUT }}
                      className="overflow-hidden"
                    >
                      <div className="divide-y divide-border/10 border-t border-border/20 bg-muted/10">
                        {groupItems.map((d) => (
                          <DownloadCard
                            key={d.id}
                            d={d}
                            onDelete={() => removeOne.mutate(d.id)}
                            onOpenDetails={() => {
                              setSelectedItem(d)
                              setDetailsOpen(true)
                            }}
                            onOpenPreview={() => {
                              setSelectedItem(d)
                              setPreviewOpen(true)
                            }}
                            compact
                            batchMode={batchMode}
                            selected={selectedIds.has(d.id)}
                            toggleSelect={toggleSelect}
                            avgFileSize={avgFileSize}
                          />
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </CollapsibleContent>
            </Collapsible>
          )
        })}

      {/* Show more groups */}
      {groups.length > 5 && !showAll && (
        <div className="flex items-center justify-center p-3 border-t border-border/20">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:text-rose-300 dark:hover:bg-rose-950/50"
            onClick={() => setShowAll(true)}
          >
            <ChevronDown className="h-3.5 w-3.5" />
            {t('library.showAllGroups', { count: totalCount, groups: groups.length })}
          </Button>
        </div>
      )}
      {showAll && groups.length > 5 && (
        <div className="flex items-center justify-center p-3 border-t border-border/20">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setShowAll(false)}
          >
            <ChevronRight className="h-3.5 w-3.5 rotate-90" />
            {t('library.collapseGroups')}
          </Button>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Download Card — enhanced with left border, chapter badge, size bar  */
/* ------------------------------------------------------------------ */
function DownloadCard({ d, onDelete, onOpenDetails, onOpenPreview, compact, batchMode, selected, toggleSelect, avgFileSize }: {
  d: DownloadItem
  onDelete: () => void
  onOpenDetails: () => void
  onOpenPreview: () => void
  compact?: boolean
  batchMode?: boolean
  selected?: boolean
  toggleSelect?: (id: string) => void
  avgFileSize?: number
}) {
  const fmt = d.format || 'pdf'
  const isFailed = d.status !== 'completed' && d.status !== 'success'
  const isBatchZip = fmt === 'batch_zip'
  const retryRef = useRef<HTMLButtonElement>(null)
  const { t } = useI18n()

  // Mini progress bar for recently completed downloads (within last 30s)
  const isRecent = (Date.now() - new Date(d.createdAt).getTime()) < 30000

  const handleRetry = useCallback(() => {
    window.open(`/api/downloads/${d.id}/file`, '_blank')
  }, [d.id])

  // Size bar data
  const fileSizeNum = Number(d.fileSizeBytes || 0)
  const avgSize = avgFileSize || fileSizeNum

  return (
    <li
      className={`group relative overflow-hidden border-l-3 transition-colors hover:bg-muted/50 ${fmtBorderColor(fmt)}`}
    >
      {/* Selection highlight */}
      {batchMode && selected && (
        <div className="absolute inset-0 bg-rose-50/30 dark:bg-rose-950/20 ring-2 ring-rose-400/30 dark:ring-rose-500/30 inset-ring pointer-events-none" />
      )}

      <div
        className={`relative flex items-center gap-3 ${compact ? 'p-2.5' : 'p-3'}`}
      >
        {/* Batch select checkbox */}
        {batchMode && (
          <button
            onClick={() => toggleSelect?.(d.id)}
            className="shrink-0 grid h-5 w-5 place-items-center rounded-md border border-border/50 bg-background transition-colors hover:bg-accent/30"
          >
            {selected ? (
              <CheckSquare2 className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            ) : (
              <Square className="h-3.5 w-3.5 text-muted-foreground/40" />
            )}
          </button>
        )}

        {/* Cover thumbnail with prominent format badge */}
        <button
          onClick={onOpenDetails}
          className="relative shrink-0 overflow-hidden rounded-lg bg-muted ring-1 ring-border/40 transition-colors cursor-pointer"
          style={{ height: compact ? 36 : 44, width: compact ? 28 : 34 }}
          title={t('library.viewDetails')}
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
            className={`absolute inset-0 grid place-items-center ${fmtColor(fmt)} ${d.coverUrl ? 'hidden' : ''}`}
          >
            {fmtIcon(fmt)}
          </div>
          {/* Prominent format badge overlay */}
          <span className={`absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full text-[8px] font-black uppercase ring-2 ring-background shadow-sm ${fmtSolid(fmt)}`}
            style={{ height: compact ? 14 : 17, width: compact ? 14 : 17 }}
            title={fmt.toUpperCase()}
          >
            {fmtLetter(fmt)}
          </span>
        </button>

        <button
          onClick={onOpenDetails}
          className="min-w-0 flex-1 text-start cursor-pointer"
          title={t('library.viewDetails')}
        >
          {/* Better hierarchy: manga title bold, chapter badge prominent */}
          <div className="flex items-center gap-1.5">
            <span className="truncate text-xs font-bold text-foreground">{d.mangaTitle}</span>
            <ChapterBadge chapterNumber={d.chapterNumber} fmt={fmt} />
          </div>
          {/* Chapter title */}
          {d.chapterTitle && d.chapterTitle !== `Chapter ${d.chapterNumber}` && (
            <div className="truncate text-[10px] text-muted-foreground italic" title={d.chapterTitle}>
              {d.chapterTitle}
            </div>
          )}
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-muted-foreground">
            <span className="font-semibold text-foreground">
              {formatBytes(d.fileSizeBytes)}
            </span>
            {/* File size progress bar */}
            <FileSizeBarColored sizeBytes={fileSizeNum} avgSize={avgSize} fmt={fmt} />
            <span className="text-muted-foreground/40">·</span>
            <span>{d.imageCount}p</span>
            <span className="text-muted-foreground/40">·</span>
            <span>q{d.quality}</span>
            <span className="text-muted-foreground/40">·</span>
            <span>{formatDuration(d.durationMs)}</span>
            <span className="text-muted-foreground/40">·</span>
            <span>{timeAgo(d.createdAt)}</span>
            {/* Format badge with icon and hover effect */}
            <FormatBadge fmt={fmt} />
            {isFailed && (
              <span
                className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40"
              >
                {d.status}
              </span>
            )}
          </div>
          {/* Mini progress bar for recently completed downloads */}
          {isRecent && !isFailed && (
            <div className="mt-1 h-1 w-full rounded-full bg-muted/40 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  fmt === 'cbz' ? 'bg-amber-500'
                  : fmt === 'zip' ? 'bg-emerald-500'
                  : fmt === 'batch_zip' ? 'bg-violet-500'
                  : 'bg-rose-500'
                }`}
                style={{ width: '100%' }}
              />
            </div>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1">
          {/* Per-chapter retry for failed downloads */}
          {isFailed && (
            <button
              ref={retryRef}
              onClick={handleRetry}
              className="grid h-7 w-7 place-items-center rounded-md bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-400 dark:hover:bg-amber-900/50 ring-1 ring-amber-200/60 dark:ring-amber-800/40 transition-colors"
              title={t('library.retryChapter')}
            >
              <RotateCw className="h-3 w-3" />
            </button>
          )}
          {/* Download button */}
          <a
            href={`/api/downloads/${d.id}/file`}
            className="grid h-7 w-7 place-items-center rounded-md bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-950 dark:text-rose-400 dark:hover:bg-rose-800 ring-1 ring-rose-200/60 dark:ring-rose-800/40 transition-colors"
            title={t('library.downloadFormat', { fmt: fmt.toUpperCase() })}
          >
            <DownloadIcon className="h-3.5 w-3.5" />
          </a>
          {/* Details button */}
          <button
            onClick={onOpenDetails}
            className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground opacity-0 transition-all duration-200 hover:bg-violet-50 hover:text-violet-600 group-hover:opacity-100 dark:text-violet-400 dark:hover:bg-violet-950/50 ring-1 ring-transparent hover:ring-violet-200/60 dark:hover:ring-violet-800/40"
            title={t('library.viewDetails')}
          >
            <InfoIcon className="h-3.5 w-3.5" />
          </button>
          {/* Preview pages button — hidden for batch_zip (no single-chapter pages) */}
          {!isBatchZip && (
            <button
              onClick={onOpenPreview}
              className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground opacity-0 transition-all duration-200 hover:bg-emerald-50 hover:text-emerald-600 group-hover:opacity-100 dark:text-emerald-400 dark:hover:bg-emerald-950/50 ring-1 ring-transparent hover:ring-emerald-200/60 dark:hover:ring-emerald-800/40"
              title={t('library.previewPages')}
            >
              <Images className="h-3.5 w-3.5" />
            </button>
          )}
          {/* Delete button */}
          <button
            onClick={onDelete}
            className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground opacity-0 transition-all duration-200 hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:text-rose-400 dark:opacity-0 dark:group-hover:opacity-100 dark:hover:bg-rose-950/50 ring-1 ring-transparent hover:ring-rose-200/60 dark:hover:ring-rose-800/40"
            title={t('common.delete')}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </li>
  )
}

/* ------------------------------------------------------------------ */
/*  Empty Library State                                                */
/* ------------------------------------------------------------------ */
function EmptyLibraryState({ hasSearch }: { hasSearch: boolean }) {
  const { t } = useI18n()
  // For scroll to parse section
  const scrollToParse = useCallback(() => {
    const parseSection = document.querySelector('[data-section="parse"]')
    if (parseSection) {
      parseSection.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  return (
    <div className="relative p-10 text-center">
      {/* Central empty icon */}
      <div className="mx-auto mb-5 grid h-20 w-20 place-items-center rounded-2xl bg-muted text-rose-500 dark:text-rose-400">
        <HardDriveDownload className="h-10 w-10" />
      </div>

      <p className="text-sm font-bold text-foreground">
        {hasSearch ? t('library.noSearchResults') : t('library.empty.title')}
      </p>
      {!hasSearch && (
        <>
          <p className="mt-2 text-xs text-muted-foreground/70 max-w-[240px] mx-auto">
            {t('library.emptyState.desc')}
          </p>
          <div className="mt-4">
            <Button
              size="sm"
              className="gap-1.5 text-xs bg-rose-500 dark:bg-rose-600 text-white hover:bg-rose-600 dark:hover:bg-rose-700"
              onClick={scrollToParse}
            >
              <HardDriveDownload className="h-3.5 w-3.5" />
              {t('library.startFirst')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
