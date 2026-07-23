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
  Image as ImageIcon,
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
import { fadeUp, staggerContainer, scaleIn, fadeIn, EASE_OUT } from '@/lib/motion'
import type { DownloadItem } from '@shared/types'
import { useMemo, useState, useEffect, useRef, useCallback } from 'react'
import { useDownloadStore } from '@/lib/store'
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
    rose: 'from-rose-400 to-rose-500 dark:from-rose-500 dark:to-rose-600',
    emerald: 'from-emerald-400 to-emerald-500 dark:from-emerald-500 dark:to-emerald-600',
    amber: 'from-amber-400 to-amber-500 dark:from-amber-500 dark:to-amber-600',
    violet: 'from-violet-400 to-violet-500 dark:from-violet-500 dark:to-violet-600',
  }
  return (
    <div className="h-1 w-full rounded-full bg-muted/60 overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
        className={`h-full rounded-full bg-gradient-to-r ${barColors[color]}`}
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
  if (fmt === 'cbz') return 'ring-1 ring-amber-200/60 dark:ring-amber-800/40 text-amber-600 dark:text-amber-400 bg-gradient-to-r from-amber-50 to-amber-100 dark:from-amber-950/50 dark:to-amber-900/30'
  if (fmt === 'zip') return 'ring-1 ring-emerald-200/60 dark:ring-emerald-800/40 text-emerald-600 dark:text-emerald-400 bg-gradient-to-r from-emerald-50 to-emerald-100 dark:from-emerald-950/50 dark:to-emerald-900/30'
  if (fmt === 'batch_zip') return 'ring-1 ring-violet-200/60 dark:ring-violet-800/40 text-violet-600 dark:text-violet-400 bg-gradient-to-r from-violet-50 to-violet-100 dark:from-violet-950/50 dark:to-violet-900/30'
  return 'ring-1 ring-rose-200/60 dark:ring-rose-800/40 text-rose-600 dark:text-rose-400 bg-gradient-to-r from-rose-50 to-rose-100 dark:from-rose-950/50 dark:to-rose-900/30'
}

/** Left border color classes for format type */
function fmtBorderColor(fmt?: string) {
  if (fmt === 'cbz') return 'border-l-amber-400 dark:border-l-amber-500'
  if (fmt === 'zip') return 'border-l-emerald-400 dark:border-l-emerald-500'
  if (fmt === 'batch_zip') return 'border-l-violet-400 dark:border-l-violet-500'
  return 'border-l-rose-400 dark:border-l-rose-500'
}

/** Accent gradient for hover reveal */
function fmtAccent(fmt?: string) {
  if (fmt === 'cbz') return 'from-amber-500/10 to-transparent'
  if (fmt === 'zip') return 'from-emerald-500/10 to-transparent'
  if (fmt === 'batch_zip') return 'from-violet-500/10 to-transparent'
  return 'from-rose-500/10 to-transparent'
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
  const label = fmt === 'batch_zip' ? 'Batch' : fmt.toUpperCase()
  return (
    <motion.span
      whileHover={{ scale: 1.08, y: -1 }}
      transition={{ duration: 0.15, ease: EASE_OUT }}
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase cursor-default select-none ${fmtBadgeColor(fmt)}`}
    >
      {fmtIcon(fmt)}
      {label}
    </motion.span>
  )
}

/* ------------------------------------------------------------------ */
/*  ChapterBadge — prominent colored circle with chapter number        */
/* ------------------------------------------------------------------ */
function ChapterBadge({ chapterNumber, fmt }: { chapterNumber: number; fmt: string }) {
  return (
    <span className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ring-1 ${fmtChapterBadgeColor(fmt)}`}>
      Ch {chapterNumber}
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
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(pct, 8)}%` }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="h-full rounded-full bg-gradient-to-r from-rose-400 to-rose-500 dark:from-rose-500 dark:to-rose-600"
      />
    </div>
  )
}

function FileSizeBarColored({ sizeBytes, avgSize, fmt }: { sizeBytes: number; avgSize: number; fmt: string }) {
  const pct = avgSize > 0 ? Math.min((sizeBytes / avgSize) * 50, 100) : 0
  const barColors = {
    rose: 'from-rose-400 to-rose-500 dark:from-rose-500 dark:to-rose-600',
    amber: 'from-amber-400 to-amber-500 dark:from-amber-500 dark:to-amber-600',
    emerald: 'from-emerald-400 to-emerald-500 dark:from-emerald-500 dark:to-emerald-600',
    violet: 'from-violet-400 to-violet-500 dark:from-violet-500 dark:to-violet-600',
  }
  const colorName = fmtColorName(fmt)
  return (
    <div className="h-0.5 w-16 rounded-full bg-muted/40 overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(pct, 8)}%` }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className={`h-full rounded-full bg-gradient-to-r ${barColors[colorName]}`}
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
      toast({ title: `Cleared ${j.deleted ?? 0} download(s)` })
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
      toast({ title: `Deleted ${selectedIds.size} downloads` })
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
    toast({ title: `Downloading ${filteredItems.length} files` })
  }, [filteredItems, toast])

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
  const sortOptions: { value: string; label: string; icon: React.ReactNode }[] = [
    { value: 'recent', label: 'Recent', icon: <Clock className="h-3 w-3" /> },
    { value: 'size', label: 'Size ↓', icon: <BarChart3 className="h-3 w-3" /> },
    { value: 'chapters', label: 'Chapters ↓', icon: <Hash className="h-3 w-3" /> },
    { value: 'name', label: 'Name', icon: <List className="h-3 w-3" /> },
    { value: 'oldest', label: 'Oldest', icon: <ArrowDownFromLine className="h-3 w-3" /> },
    { value: 'fastest', label: 'Fastest', icon: <Zap className="h-3 w-3" /> },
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
            <h3 className="text-sm font-bold text-foreground">Library</h3>
            <p className="text-[11px] text-muted-foreground">
              {filteredItems.length} file(s) · {formatBytes(totalSize)}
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
                  {batchMode ? 'Exit batch mode' : 'Batch select'}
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
                title="Flat list"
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
                title="Grouped by manga"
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

      {/* Batch actions bar */}
      <AnimatePresence>
        {batchMode && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="border-b border-border/40 bg-gradient-to-r from-rose-50/50 to-pink-50/30 dark:from-rose-950/30 dark:to-pink-950/20 overflow-hidden"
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
                {selectedIds.size === displayItems.length ? 'Deselect all' : 'Select all'}
              </Button>
              <span className="text-[11px] text-muted-foreground font-mono tabular-nums">
                {selectedIds.size} selected
              </span>
              {selectedIds.size > 0 && (
                <>
                  <Button
                    size="sm"
                    className="h-7 gap-1.5 text-[11px] bg-gradient-to-r from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600 text-white shadow-sm hover:shadow-md"
                    onClick={() => removeSelected.mutate(Array.from(selectedIds))}
                    disabled={removeSelected.isPending}
                  >
                    <Trash2 className="h-3 w-3" /> Delete selected
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1.5 text-[11px] border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/40"
                    onClick={downloadAllAsZip}
                  >
                    <Archive className="h-3 w-3" /> Download all as ZIP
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

      {/* Enhanced Stats dashboard — 2x2 grid with colored backgrounds */}
      {items.length > 0 && (
        <motion.div
          variants={staggerContainer(0.06, 0.02)}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-2 gap-3 border-b border-border/40 p-4 bg-gradient-to-br from-muted/20 to-transparent"
        >
          <motion.div variants={fadeUp} className="relative overflow-hidden rounded-xl border border-border/40 bg-gradient-to-br from-rose-50/50 to-card dark:from-rose-950/20 dark:to-card p-3 shadow-sm">
            <div className="absolute -top-6 -right-6 h-16 w-16 rounded-full bg-rose-500/10 blur-2xl" />
            <div className="relative flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 ring-1 ring-rose-200/60 dark:ring-rose-800/40">
                <Hash className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Downloads</div>
                <AnimatedCounter
                  value={items.length}
                  className="text-sm font-bold text-foreground"
                />
                <SparklineBar value={items.length} max={Math.max(items.length * 2, 1)} color="rose" />
              </div>
            </div>
          </motion.div>

          <motion.div variants={fadeUp} className="relative overflow-hidden rounded-xl border border-border/40 bg-gradient-to-br from-emerald-50/50 to-card dark:from-emerald-950/20 dark:to-card p-3 shadow-sm">
            <div className="absolute -top-6 -right-6 h-16 w-16 rounded-full bg-emerald-500/10 blur-2xl" />
            <div className="relative flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-200/60 dark:ring-emerald-800/40">
                <FileCheck2 className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Pages</div>
                <AnimatedCounter
                  value={totalPages}
                  className="text-sm font-bold text-foreground"
                />
                <SparklineBar value={totalPages} max={maxPages * items.length} color="emerald" />
              </div>
            </div>
          </motion.div>

          <motion.div variants={fadeUp} className="relative overflow-hidden rounded-xl border border-border/40 bg-gradient-to-br from-amber-50/50 to-card dark:from-amber-950/20 dark:to-card p-3 shadow-sm">
            <div className="absolute -top-6 -right-6 h-16 w-16 rounded-full bg-amber-500/10 blur-2xl" />
            <div className="relative flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 ring-1 ring-amber-200/60 dark:ring-amber-800/40">
                <BarChart3 className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Total size</div>
                <AnimatedCounter
                  value={totalSize}
                  formatter={(v) => formatBytes(v)}
                  className="text-sm font-bold text-foreground"
                />
                <SparklineBar value={totalSize} max={maxFileSize * items.length} color="amber" />
              </div>
            </div>
          </motion.div>

          <motion.div variants={fadeUp} className="relative overflow-hidden rounded-xl border border-border/40 bg-gradient-to-br from-violet-50/50 to-card dark:from-violet-950/20 dark:to-card p-3 shadow-sm">
            <div className="absolute -top-6 -right-6 h-16 w-16 rounded-full bg-violet-500/10 blur-2zl" />
            <div className="relative flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400 ring-1 ring-violet-200/60 dark:ring-violet-800/40">
                <TrendingUp className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Avg speed</div>
                <AnimatedCounter
                  value={avgSpeed}
                  formatter={(v) => v > 0 ? `${v.toFixed(1)} img/s` : '—'}
                  className="text-sm font-bold text-foreground"
                />
                <SparklineBar value={avgSpeed} max={Math.max(avgSpeed * 2, 1)} color="violet" />
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Search & Filter bar — enhanced with sort selector */}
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
                    {opt.label}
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
            <motion.ul layout className="divide-y divide-border/10">
              <AnimatePresence initial={false}>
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
              </AnimatePresence>
            </motion.ul>
          )}
          {/* Show more / Show all pagination */}
          {viewMode === 'flat' && hasMore && !showAll && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center justify-center p-3 border-t border-border/20"
            >
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:text-rose-300 dark:hover:bg-rose-950/50"
                onClick={() => setShowAll(true)}
              >
                <ChevronDown className="h-3.5 w-3.5" />
                Show all {filteredItems.length} downloads
              </Button>
            </motion.div>
          )}
          {viewMode === 'flat' && showAll && hasMore && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center justify-center p-3 border-t border-border/20"
            >
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setShowAll(false)}
              >
                <ChevronRight className="h-3.5 w-3.5 rotate-90" />
                Show first {MAX_DEFAULT} only
              </Button>
            </motion.div>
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

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }))
  }

  // Batch download all chapters in a group as ZIP
  const batchDownload = useCallback((groupItems: DownloadItem[]) => {
    for (const d of groupItems) {
      window.open(`/api/downloads/${d.id}/file`, '_blank')
    }
    toast({ title: `Downloading ${groupItems.length} files` })
  }, [toast])

  const displayedGroupCount = showAll ? groups.length : Math.min(groups.length, 5)

  return (
    <motion.div layout className="divide-y divide-border/10">
      <AnimatePresence initial={false}>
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
              {/* Enhanced group header — bigger, bolder, with cover and count badge */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="group relative"
              >
                <CollapsibleTrigger asChild>
                  <button className="relative flex w-full items-center gap-3 p-3 transition-colors hover:bg-accent/30 text-left cursor-pointer">
                    {/* Expand/collapse chevron with animation */}
                    <motion.span
                      animate={{ rotate: isOpen ? 90 : 0 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="grid h-5 w-5 place-items-center rounded-md text-muted-foreground"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </motion.span>

                    {/* Cover thumbnail — larger */}
                    <div className="relative h-12 w-9 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-muted to-muted/60 ring-1 ring-border/40 transition-all duration-200 group-hover:ring-rose-300/60 dark:group-hover:ring-rose-700/40">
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
                          {groupItems.length} ch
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
                      title="Download all chapters"
                    >
                      <FolderDown className="h-3 w-3" />
                      Download all
                    </Button>
                  </button>
                </CollapsibleTrigger>
              </motion.div>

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
      </AnimatePresence>

      {/* Show more groups */}
      {groups.length > 5 && !showAll && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center justify-center p-3 border-t border-border/20"
        >
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:text-rose-300 dark:hover:bg-rose-950/50"
            onClick={() => setShowAll(true)}
          >
            <ChevronDown className="h-3.5 w-3.5" />
            Show all {totalCount} downloads in {groups.length} groups
          </Button>
        </motion.div>
      )}
      {showAll && groups.length > 5 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center justify-center p-3 border-t border-border/20"
        >
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setShowAll(false)}
          >
            <ChevronRight className="h-3.5 w-3.5 rotate-90" />
            Collapse groups
          </Button>
        </motion.div>
      )}
    </motion.div>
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

  // Mini progress bar for recently completed downloads (within last 30s)
  const isRecent = (Date.now() - new Date(d.createdAt).getTime()) < 30000

  const handleRetry = useCallback(() => {
    window.open(`/api/downloads/${d.id}/file`, '_blank')
  }, [d.id])

  // Size bar data
  const fileSizeNum = Number(d.fileSizeBytes || 0)
  const avgSize = avgFileSize || fileSizeNum

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className={`group relative overflow-hidden border-l-3 ${fmtBorderColor(fmt)}`}
    >
      {/* Animated gradient reveal on hover */}
      <motion.div
        initial={{ opacity: 0 }}
        whileHover={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        className={`absolute inset-0 bg-gradient-to-r ${fmtAccent(fmt)} via-transparent to-transparent pointer-events-none`}
      />
      {/* Hover lift shadow */}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-rose-500/0 via-emerald-500/0 to-transparent group-hover:from-rose-500/20 group-hover:via-emerald-500/10 transition-all duration-300 pointer-events-none" />
      {/* Selection highlight */}
      {batchMode && selected && (
        <div className="absolute inset-0 bg-rose-50/30 dark:bg-rose-950/20 ring-2 ring-rose-400/30 dark:ring-rose-500/30 inset-ring pointer-events-none" />
      )}

      <motion.div
        whileHover={{ y: -2, boxShadow: '0 6px 16px rgba(0,0,0,0.1)' }}
        transition={{ duration: 0.2 }}
        className={`relative flex items-center gap-3 transition-colors group-hover:bg-accent/30 ${compact ? 'p-2.5' : 'p-3'}`}
      >
        {/* Batch select checkbox */}
        {batchMode && (
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => toggleSelect?.(d.id)}
            className="shrink-0 grid h-5 w-5 place-items-center rounded-md border border-border/50 bg-background transition-colors hover:bg-accent/30"
          >
            {selected ? (
              <CheckSquare2 className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            ) : (
              <Square className="h-3.5 w-3.5 text-muted-foreground/40" />
            )}
          </motion.button>
        )}

        {/* Cover thumbnail with prominent format badge */}
        <button
          onClick={onOpenDetails}
          className="relative shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-muted to-muted/60 dark:from-muted/40 dark:to-muted/20 ring-1 ring-border/40 transition-all duration-200 group-hover:ring-rose-300/60 dark:group-hover:ring-rose-700/40 group-hover:scale-105 cursor-pointer"
          style={{ height: compact ? 36 : 44, width: compact ? 28 : 34 }}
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
          className="min-w-0 flex-1 text-left cursor-pointer"
          title="View details"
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
              <motion.span
                whileHover={{ scale: 1.05 }}
                className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase ring-1 ring-rose-200/60 dark:ring-rose-800/40 text-rose-600 dark:text-rose-400 bg-gradient-to-r from-rose-50 to-red-50 dark:from-rose-950/50 dark:to-red-950/30"
              >
                {d.status}
              </motion.span>
            )}
          </div>
          {/* Mini progress bar for recently completed downloads */}
          {isRecent && !isFailed && (
            <div className="mt-1 h-1 w-full rounded-full bg-muted/40 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: '100%' }}
                transition={{ duration: 0.8, ease: EASE_OUT }}
                className={`h-full rounded-full ${
                  fmt === 'cbz' ? 'bg-gradient-to-r from-amber-500 to-amber-400 dark:from-amber-400 dark:to-amber-300'
                  : fmt === 'zip' ? 'bg-gradient-to-r from-emerald-500 to-emerald-400 dark:from-emerald-400 dark:to-emerald-300'
                  : fmt === 'batch_zip' ? 'bg-gradient-to-r from-violet-500 to-violet-400 dark:from-violet-400 dark:to-violet-300'
                  : 'bg-gradient-to-r from-rose-500 to-rose-400 dark:from-rose-400 dark:to-rose-300'
                }`}
              />
            </div>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1">
          {/* Per-chapter retry for failed downloads */}
          {isFailed && (
            <motion.button
              ref={retryRef}
              onClick={handleRetry}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              className="grid h-7 w-7 place-items-center rounded-md bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-400 dark:hover:bg-amber-900/50 ring-1 ring-amber-200/60 dark:ring-amber-800/40 transition-colors"
              title="Retry this chapter"
            >
              <RotateCw className="h-3 w-3" />
            </motion.button>
          )}
          {/* Download button */}
          <motion.a
            href={`/api/downloads/${d.id}/file`}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="grid h-7 w-7 place-items-center rounded-md bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-950 dark:text-rose-400 dark:hover:bg-rose-800 ring-1 ring-rose-200/60 dark:ring-rose-800/40 transition-colors"
            title={`Download ${fmt.toUpperCase()}`}
          >
            <DownloadIcon className="h-3.5 w-3.5" />
          </motion.a>
          {/* Details button */}
          <button
            onClick={onOpenDetails}
            className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground opacity-0 transition-all duration-200 hover:bg-violet-50 hover:text-violet-600 group-hover:opacity-100 dark:text-violet-400 dark:hover:bg-violet-950/50 ring-1 ring-transparent hover:ring-violet-200/60 dark:hover:ring-violet-800/40"
            title="View details"
          >
            <InfoIcon className="h-3.5 w-3.5" />
          </button>
          {/* Preview pages button — hidden for batch_zip (no single-chapter pages) */}
          {!isBatchZip && (
            <button
              onClick={onOpenPreview}
              className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground opacity-0 transition-all duration-200 hover:bg-emerald-50 hover:text-emerald-600 group-hover:opacity-100 dark:text-emerald-400 dark:hover:bg-emerald-950/50 ring-1 ring-transparent hover:ring-emerald-200/60 dark:hover:ring-emerald-800/40"
              title="Preview pages"
            >
              <Images className="h-3.5 w-3.5" />
            </button>
          )}
          {/* Delete button */}
          <button
            onClick={onDelete}
            className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground opacity-0 transition-all duration-200 hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:text-rose-400 dark:opacity-0 dark:group-hover:opacity-100 dark:hover:bg-rose-950/50 ring-1 ring-transparent hover:ring-rose-200/60 dark:hover:ring-rose-800/40"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </motion.div>
    </motion.li>
  )
}

/* ------------------------------------------------------------------ */
/*  Empty Library State — enhanced with gradient circle and CTA button  */
/* ------------------------------------------------------------------ */
const floatingIcons = [
  { icon: <BookOpen className="h-5 w-5" />, delay: 0, x: -30, y: 10, color: 'text-rose-400 dark:text-rose-500' },
  { icon: <Archive className="h-4 w-4" />, delay: 0.4, x: 25, y: -15, color: 'text-amber-400 dark:text-amber-500' },
  { icon: <ImageIcon className="h-4 w-4" />, delay: 0.8, x: -10, y: -20, color: 'text-emerald-400 dark:text-emerald-500' },
  { icon: <Package className="h-3.5 w-3.5" />, delay: 1.2, x: 20, y: 12, color: 'text-violet-400 dark:text-violet-500' },
  { icon: <Zap className="h-4 w-4" />, delay: 1.6, x: -20, y: -10, color: 'text-pink-400 dark:text-pink-500' },
]

function EmptyLibraryState({ hasSearch }: { hasSearch: boolean }) {
  // For scroll to parse section
  const scrollToParse = useCallback(() => {
    const parseSection = document.querySelector('[data-section="parse"]')
    if (parseSection) {
      parseSection.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, ease: EASE_OUT }}
      className="relative p-10 text-center"
    >
      {/* Central empty icon — larger, in gradient circle */}
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: EASE_OUT }}
        className="relative mx-auto mb-5 grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-br from-rose-100 via-pink-50 to-rose-50 dark:from-rose-950/40 dark:via-pink-950/30 dark:to-rose-950/20 text-rose-500 dark:text-rose-400 ring-1 ring-rose-200/40 dark:ring-rose-800/30 shadow-lg shadow-rose-500/10"
      >
        <HardDriveDownload className="h-10 w-10" />

        {/* Floating animated icons around the central icon */}
        {floatingIcons.map((item, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: 0, y: 0 }}
            animate={{
              opacity: [0, 0.7, 0.5, 0.7, 0.5],
              x: [0, item.x, item.x * 0.8, item.x, item.x * 0.9],
              y: [0, item.y, item.y * 1.2, item.y, item.y * 0.8],
            }}
            transition={{
              duration: 3,
              delay: item.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className={`absolute ${item.color}`}
          >
            {item.icon}
          </motion.div>
        ))}
      </motion.div>

      <motion.p
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.35 }}
        className="text-sm font-bold text-foreground"
      >
        {hasSearch ? 'No results match your search' : 'Your download library is empty'}
      </motion.p>
      {!hasSearch && (
        <>
          <motion.p
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.35 }}
            className="mt-2 text-xs text-muted-foreground/70 max-w-[240px] mx-auto"
          >
            Completed chapter downloads appear here with format badges, file size bars, and chapter info.
          </motion.p>
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.55, duration: 0.35 }}
            className="mt-4"
          >
            <Button
              size="sm"
              className="gap-1.5 text-xs bg-gradient-to-r from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600 text-white shadow-sm hover:shadow-md"
              onClick={scrollToParse}
            >
              <HardDriveDownload className="h-3.5 w-3.5" />
              Start your first download
            </Button>
          </motion.div>
        </>
      )}

      {/* Decorative gradient orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-[0.04] dark:opacity-[0.02]">
        <div className="absolute -left-8 -top-8 h-32 w-32 rounded-full bg-rose-500 blur-3xl" />
        <div className="absolute -right-8 -bottom-8 h-28 w-28 rounded-full bg-emerald-500 blur-3xl" />
        <div className="absolute left-1/2 bottom-0 h-24 w-24 rounded-full bg-amber-500 blur-3xl" />
      </div>
    </motion.div>
  )
}
