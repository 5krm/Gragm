'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Download,
  Loader2,
  CheckCircle2,
  XCircle,
  Terminal,
  Trash2,
  X,
  Gauge,
  Image as ImageIcon,
  Clock,
  Activity,
  RotateCw,
  Rocket,
  CircleDot,
  Timer,
  List,
  GitBranch,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useDownloadStore } from '@/lib/store'
import { useSession } from '@/lib/session'
import { formatBytes, formatDuration } from '@/lib/format'
import {
  staggerContainer,
  fadeUp,
  slideInTop,
  fadeIn,
  scaleIn,
  EASE_OUT,
} from '@/lib/motion'

/** Circular progress ring SVG */
function ProgressRing({
  progress,
  size = 40,
  strokeWidth = 3,
  accentClass = 'text-rose-500 dark:text-rose-400',
  trackClass = 'text-rose-200 dark:text-rose-900/50',
}: {
  progress: number // 0–100
  size?: number
  strokeWidth?: number
  accentClass?: string
  trackClass?: string
}) {
  const r = (size - strokeWidth) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (progress / 100) * circ

  return (
    <svg width={size} height={size} className="shrink-0">
      {/* Track */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={strokeWidth}
        className={trackClass}
        stroke="currentColor"
      />
      {/* Progress arc */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={strokeWidth}
        stroke="currentColor"
        className={accentClass}
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'strokeDashoffset 0.4s ease-out' }}
      />
    </svg>
  )
}

export function ProgressPanel() {
  const {
    isDownloading,
    queueTotal,
    chapters,
    log,
    summary,
    startedAt,
    finishedAt,
    cancelDownload,
    clearLog,
    startDownload,
    retryFailed,
    retryChapter,
    connected,
  } = useDownloadStore()
  const { manga, selected, settings } = useSession()

  const elapsed = useElapsed(startedAt, isDownloading)
  const [viewMode, setViewMode] = useState<'list' | 'timeline'>('list')

  const onStart = () => {
    if (!manga) return
    const list = manga.chapters
      .filter((c) => selected.has(c.number))
      .sort((a, b) => a.number - b.number)
    if (!list.length) return
    startDownload({
      mangaUrl: manga.url,
      mangaTitle: manga.title,
      coverUrl: manga.coverUrl,
      chapters: list.map((c) => ({ url: c.url, title: c.title, number: c.number })),
      quality: settings.quality,
      workers: settings.workers,
      format: settings.format,
      session: (manga as any).session,
      pdfMetadata: settings.pdfMetadata,
      batchZip: settings.batchZip,
    })
  }

  const onRetry = () => {
    retryFailed()
  }

  const done = chapters.filter((c) => c.status === 'done').length
  const failed = chapters.filter((c) => c.status === 'failed').length
  const active = chapters.find((c) => c.status === 'active')
  const overallPct = queueTotal > 0 ? Math.round(((done + failed) / queueTotal) * 100) : 0
  const canRetry = !isDownloading && failed > 0

  const totalImages = chapters.reduce((s, c) => s + (c.downloaded || 0), 0)
  const estimatedSpeed = elapsed > 0 ? totalImages / (elapsed / 1000) : 0

  // ETA calculation
  const eta = useMemo(() => {
    if (!isDownloading || estimatedSpeed <= 0) return null
    const remainingImages = chapters.reduce((s, c) => {
      if (c.status === 'done' || c.status === 'failed') return s
      if (c.status === 'active') return s + (c.imageCount - c.downloaded)
      // pending chapters — use average image count from done chapters for estimate
      return s + (c.imageCount || avgImageCount)
    }, 0)
    const avgImageCount = chapters.filter((c) => c.status === 'done' && c.imageCount > 0).length > 0
      ? chapters.filter((c) => c.status === 'done' && c.imageCount > 0).reduce((s, c) => s + c.imageCount, 0) /
        chapters.filter((c) => c.status === 'done' && c.imageCount > 0).length
      : 30 // fallback default
    if (remainingImages <= 0) return null
    const remainingSeconds = remainingImages / estimatedSpeed
    return formatDuration(remainingSeconds * 1000)
  }, [isDownloading, estimatedSpeed, chapters])

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/50 bg-card shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/50 p-4">
        <div className="flex items-center gap-2">
          <div className={`grid h-8 w-8 place-items-center rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 ${isDownloading ? 'status-pulse' : ''}`}>
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Download Progress</h3>
            <p className="text-[11px] text-muted-foreground">
              {isDownloading ? (
                <span className="flex items-center gap-1.5">
                  <span className="relative inline-flex h-2 w-2">
                    <span className="live-dot absolute inline-flex h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Live</span>
                  <span className="text-muted-foreground">· streaming from downloader service</span>
                </span>
              ) : 'Idle'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Timeline/List toggle */}
          {chapters.length > 0 && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0 text-muted-foreground"
                    onClick={() => setViewMode(viewMode === 'list' ? 'timeline' : 'list')}
                  >
                    {viewMode === 'list' ? <GitBranch className="h-3.5 w-3.5" /> : <List className="h-3.5 w-3.5" />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  {viewMode === 'list' ? 'Switch to timeline view' : 'Switch to list view'}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          {isDownloading ? (
            <Button
              size="sm"
              variant="destructive"
              className="h-8 gap-1 text-xs"
              onClick={cancelDownload}
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </Button>
          ) : (
            <>
              {canRetry && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1 border-amber-300 bg-amber-50 text-xs text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/40"
                  onClick={onRetry}
                  disabled={!connected}
                  title={`Retry ${failed} failed chapter(s)`}
                >
                  <RotateCw className="h-3.5 w-3.5" /> Retry {failed} failed
                </Button>
              )}
              <Button
                size="sm"
                className="h-8 gap-1 bg-rose-600 dark:bg-rose-500 text-xs hover:bg-rose-700 dark:hover:bg-rose-600"
                disabled={!manga || selected.size === 0 || !connected}
                onClick={onStart}
              >
                <Download className="h-3.5 w-3.5" />
                Download{selected.size > 0 ? ` ${selected.size} ch` : ''}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Stat strip — with animated value transitions */}
      <motion.div
        variants={staggerContainer(0.04, 0.02)}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-2 gap-px border-b border-border/50 bg-border/50 sm:grid-cols-5"
      >
        <Stat label="Chapters" value={`${done + failed}/${queueTotal || selected.size}`} icon={<Download className="h-3 w-3" />} accent="rose" />
        <Stat label="Images" value={`${totalImages}`} icon={<ImageIcon className="h-3 w-3" />} accent="amber" />
        <Stat
          label="Elapsed"
          value={formatDuration(elapsed)}
          icon={<Clock className="h-3 w-3" />}
          accent="slate"
        />
        <Stat
          label="Speed"
          value={estimatedSpeed > 0 ? `${estimatedSpeed.toFixed(1)} img/s` : '—'}
          icon={<Gauge className="h-3 w-3" />}
          accent={isDownloading ? 'emerald' : 'slate'}
        />
        <Stat
          label="ETA"
          value={eta || '—'}
          icon={<Timer className="h-3 w-3" />}
          accent={eta ? 'violet' : 'slate'}
        />
      </motion.div>

      {/* Overall progress */}
      <div className="border-b border-border/50 p-4">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-foreground flex items-center gap-1.5">
            {isDownloading ? (
              <Rocket className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
            ) : (
              <CircleDot className="h-3.5 w-3.5 text-muted-foreground" />
            )}
            Overall
          </span>
          <span className="text-muted-foreground tabular-nums font-mono">{overallPct}%</span>
        </div>
        <Progress value={overallPct} className="h-2.5 bg-rose-100 dark:bg-rose-950/50 [&>div]:bg-gradient-to-r [&>div]:from-rose-500 [&>div]:to-pink-500 [&>div]:transition-all [&>div]:duration-300" />
        {done + failed > 0 && (
          <div className="mt-1.5 flex items-center gap-3 text-[10px] text-muted-foreground">
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">✓ {done} ok</span>
            {failed > 0 && <span className="text-rose-600 dark:text-rose-400 font-medium">✗ {failed} failed</span>}
            {queueTotal - done - failed > 0 && isDownloading && (
              <span className="text-muted-foreground font-medium">{queueTotal - done - failed} remaining</span>
            )}
          </div>
        )}

        {/* Active chapter with progress ring */}
        <AnimatePresence>
          {active && (
            <motion.div
              key="active-chapter"
              initial="hidden"
              animate="visible"
              exit="hidden"
              variants={fadeIn}
              className="mt-3 flex items-center gap-4 rounded-lg bg-gradient-to-r from-rose-50/70 to-pink-50/50 dark:from-rose-950/30 dark:to-pink-950/20 p-3 text-[11px] ring-1 ring-rose-200/50 dark:ring-rose-800/50"
            >
              {/* Progress ring for active chapter */}
              <ProgressRing
                progress={active.imageCount ? (active.downloaded / active.imageCount) * 100 : 0}
                size={44}
                strokeWidth={3}
                accentClass="text-rose-500 dark:text-rose-400"
                trackClass="text-rose-200 dark:text-rose-900/50"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-1 truncate">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {active.chapterTitle}
                  </span>
                  <span className="font-mono text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                    {active.downloaded}/{active.imageCount}
                    {active.failed > 0 && (
                      <span className="ml-1 text-rose-400">· {active.failed} fail</span>
                    )}
                  </span>
                </div>
                <Progress
                  value={active.imageCount ? (active.downloaded / active.imageCount) * 100 : 0}
                  className="mt-2 h-1.5 bg-rose-200 dark:bg-rose-950/50 [&>div]:bg-rose-600 [&>div]:dark:bg-rose-400 progress-glow"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Chapter list / Timeline + log */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        <div className="border-b border-border/50 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between px-4 py-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              {viewMode === 'timeline' ? 'Timeline' : 'Chapters'}
            </span>
            <Badge variant="outline" className="border-rose-200 dark:border-rose-800 text-[10px] text-rose-700 dark:text-rose-400">
              {chapters.length}
            </Badge>
          </div>

          {viewMode === 'timeline' ? (
            <TimelineView
              chapters={chapters}
              isDownloading={isDownloading}
              retryChapter={retryChapter}
              connected={connected}
            />
          ) : (
            <ScrollArea className="h-72 lg:h-[calc(100%-2rem)]">
              <ul className="divide-y divide-border/50">
                {chapters.length === 0 && (
                  <li className="px-4 py-8 text-center text-xs text-muted-foreground">
                    <Activity className="mx-auto mb-2 h-5 w-5 text-muted-foreground/30" />
                    No download activity yet.
                  </li>
                )}
                {chapters.map((c) => (
                  <ChapterRow
                    key={c.index}
                    chapter={c}
                    isDownloading={isDownloading}
                    retryChapter={retryChapter}
                    connected={connected}
                  />
                ))}
              </ul>
            </ScrollArea>
          )}
        </div>

        <div className="flex min-h-0 flex-col">
          <div className="flex items-center justify-between px-4 py-2">
            <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              <Terminal className="h-3 w-3" /> Log
            </span>
            <Button
              size="sm"
              variant="ghost"
              className="h-6 gap-1 px-2 text-[10px] text-muted-foreground"
              onClick={clearLog}
            >
              <Trash2 className="h-3 w-3" /> Clear
            </Button>
          </div>
          <LogFeed />
        </div>
      </div>

      {summary && (
        <motion.div
          initial="hidden"
          animate="visible"
          variants={slideInTop}
          className="border-t border-border/50 bg-gradient-to-r from-emerald-50/50 to-card p-3 text-xs dark:from-emerald-950/20"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-bold text-foreground">Summary</span>
            <span className="text-emerald-700 dark:text-emerald-400">✓ {summary.success} ok</span>
            {summary.failed > 0 && <span className="text-rose-600 dark:text-rose-400">✗ {summary.failed} failed</span>}
            <span className="text-muted-foreground">
              {formatDuration(summary.durationMs)} · {summary.totalImages} images
            </span>
            {summary.avgSpeed > 0 && (
              <span className="text-muted-foreground">{summary.avgSpeed.toFixed(1)} img/s avg</span>
            )}
            {canRetry && (
              <Button
                size="sm"
                variant="outline"
                className="ml-auto h-7 gap-1 border-amber-300 bg-amber-50 text-[11px] text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/40"
                onClick={onRetry}
                disabled={!connected}
              >
                <RotateCw className="h-3 w-3" /> Retry failed
              </Button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  )
}

/* ─── Stat tile with animated transitions ─── */

function Stat({
  label,
  value,
  icon,
  accent,
}: {
  label: string
  value: string
  icon: React.ReactNode
  accent: 'rose' | 'amber' | 'emerald' | 'slate' | 'violet'
}) {
  const palette = {
    rose: 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/50',
    amber: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/50',
    emerald: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/50',
    violet: 'text-violet-600 bg-violet-50 dark:text-violet-400 dark:bg-violet-950/50',
    slate: 'text-muted-foreground bg-muted',
  }[accent]
  return (
    <motion.div
      variants={fadeUp}
      className="flex items-center gap-2 bg-card p-3"
      layout
      transition={{ layout: { duration: 0.35, ease: EASE_OUT } }}
    >
      <span className={`grid h-7 w-7 place-items-center rounded-md ${palette}`}>{icon}</span>
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
        <motion.div
          className="truncate text-sm font-bold tabular-nums text-foreground"
          layout
          transition={{ duration: 0.35, ease: EASE_OUT }}
          key={value}
        >
          {value}
        </motion.div>
      </div>
    </motion.div>
  )
}

/* ─── Chapter row in list mode ─── */

function ChapterRow({
  chapter: c,
  isDownloading,
  retryChapter,
  connected,
}: {
  chapter: import('@/lib/store').ChapterProgress
  isDownloading: boolean
  retryChapter: (idx: number) => void
  connected: boolean
}) {
  // State-specific styling
  const rowBg =
    c.status === 'done'
      ? 'bg-emerald-50/20 dark:bg-emerald-950/10'
      : c.status === 'failed'
        ? 'bg-rose-50/20 dark:bg-rose-950/10'
        : c.status === 'active'
          ? 'bg-rose-50/30 dark:bg-rose-950/20'
          : ''

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={`group relative flex items-center gap-3 px-4 py-2.5 ${rowBg}`}
    >
      {/* Status icon or progress ring */}
      {c.status === 'active' ? (
        <ProgressRing
          progress={c.imageCount ? (c.downloaded / c.imageCount) * 100 : 0}
          size={28}
          strokeWidth={2.5}
          accentClass="text-rose-500 dark:text-rose-400"
          trackClass="text-rose-200 dark:text-rose-900/50"
        />
      ) : (
        <StatusIcon status={c.status} />
      )}

      <div className="min-w-0 flex-1">
        <div className={`truncate text-xs font-semibold ${
          c.status === 'done' ? 'text-emerald-700 dark:text-emerald-400' :
          c.status === 'failed' ? 'text-rose-700 dark:text-rose-400' :
          'text-foreground'
        }`}>
          {c.chapterTitle}
        </div>
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
          {c.status === 'active' && (
            <>
              <span className="tabular-nums font-mono">
                {c.downloaded}/{c.imageCount} pages
              </span>
              {c.failed > 0 && <span className="text-rose-400">{c.failed} failed</span>}
            </>
          )}
          {c.status === 'done' && c.fileSizeBytes && (
            <>
              <span className="text-emerald-600 dark:text-emerald-400">{formatBytes(c.fileSizeBytes)}</span>
              <span>· {c.imageCount} pages</span>
              {c.durationMs && <span>· {formatDuration(c.durationMs)}</span>}
            </>
          )}
          {c.status === 'failed' && <span className="text-rose-500 dark:text-rose-400">failed</span>}
          {c.status === 'pending' && <span>queued</span>}
        </div>
      </div>

      {/* Prominent retry button for failed chapters */}
      {c.status === 'failed' && !isDownloading && (
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => retryChapter(c.index)}
          disabled={!connected}
          title={`Retry "${c.chapterTitle}"`}
          className="flex h-7 items-center gap-1 rounded-md bg-amber-100 text-amber-700 px-2 opacity-70 transition-all hover:bg-amber-200 hover:opacity-100 group-hover:opacity-100 dark:bg-amber-950/50 dark:text-amber-400 dark:hover:bg-amber-900/50 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <RotateCw className="h-3 w-3" />
          <span className="text-[10px] font-bold">Retry</span>
        </motion.button>
      )}
      {c.status === 'done' && c.downloadId && (
        <a
          href={`/api/downloads/${c.downloadId}/file`}
          className="rounded-md bg-rose-100 dark:bg-rose-950/50 px-2 py-1 text-[10px] font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-200 dark:hover:bg-rose-900/50 transition-colors"
        >
          {(c as any).format || 'PDF'}
        </a>
      )}
    </motion.li>
  )
}

/* ─── Timeline view ─── */

function TimelineView({
  chapters,
  isDownloading,
  retryChapter,
  connected,
}: {
  chapters: import('@/lib/store').ChapterProgress[]
  isDownloading: boolean
  retryChapter: (idx: number) => void
  connected: boolean
}) {
  return (
    <ScrollArea className="h-72 lg:h-[calc(100%-2rem)]">
      {chapters.length === 0 && (
        <div className="px-4 py-8 text-center text-xs text-muted-foreground">
          <Activity className="mx-auto mb-2 h-5 w-5 text-muted-foreground/30" />
          No download activity yet.
        </div>
      )}
      <div className="relative px-6 py-4">
        {/* Vertical line */}
        <div className="absolute left-[14px] top-0 bottom-0 w-[2px] bg-border/50" />

        <AnimatePresence initial={false}>
          {chapters.map((c, i) => {
            const dotColor =
              c.status === 'done'
                ? 'bg-emerald-500 dark:bg-emerald-400 ring-emerald-500/30'
                : c.status === 'failed'
                  ? 'bg-rose-500 dark:bg-rose-400 ring-rose-500/30'
                  : c.status === 'active'
                    ? 'bg-rose-500 dark:bg-rose-400 ring-rose-500/30 status-pulse'
                    : 'bg-muted-foreground/40 ring-muted-foreground/10'

            return (
              <motion.div
                key={c.index}
                layout
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1], delay: i * 0.02 }}
                className="relative flex items-start gap-4 pb-4"
              >
                {/* Timeline dot */}
                <div className={`relative z-10 mt-1 h-[10px] w-[10px] rounded-full ring-[3px] ${dotColor}`} />

                {/* Content */}
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-[11px] font-semibold ${
                    c.status === 'done' ? 'text-emerald-700 dark:text-emerald-400' :
                    c.status === 'failed' ? 'text-rose-700 dark:text-rose-400' :
                    c.status === 'active' ? 'text-rose-800 dark:text-rose-200' :
                    'text-muted-foreground'
                  }`}>
                    {c.chapterTitle}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                    {c.status === 'active' && (
                      <>
                        <span className="tabular-nums font-mono">{c.downloaded}/{c.imageCount}</span>
                        <Loader2 className="h-2.5 w-2.5 animate-spin text-rose-500 dark:text-rose-400" />
                      </>
                    )}
                    {c.status === 'done' && c.fileSizeBytes && (
                      <span className="text-emerald-600 dark:text-emerald-400">{formatBytes(c.fileSizeBytes)}</span>
                    )}
                    {c.status === 'failed' && (
                      <>
                        <span className="text-rose-500 dark:text-rose-400">Error</span>
                        {!isDownloading && (
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => retryChapter(c.index)}
                            disabled={!connected}
                            className="flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 hover:bg-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:hover:bg-amber-900/50"
                          >
                            <RotateCw className="h-2 w-2" /> Retry
                          </motion.button>
                        )}
                      </>
                    )}
                    {c.status === 'pending' && <span>Queued</span>}
                  </div>
                </div>

                {/* Download badge for done */}
                {c.status === 'done' && c.downloadId && (
                  <a
                    href={`/api/downloads/${c.downloadId}/file`}
                    className="shrink-0 rounded bg-emerald-100 dark:bg-emerald-950/50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-400"
                  >
                    {(c as any).format || 'PDF'}
                  </a>
                )}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ScrollArea>
  )
}

function StatusIcon({ status }: { status: string }) {
  if (status === 'done')
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
  if (status === 'failed') return <XCircle className="h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
  if (status === 'active')
    return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-rose-500 dark:text-rose-400" />
  return <div className="h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/30" />
}

/* ─── Enhanced Log feed ─── */

function LogFeed() {
  const log = useDownloadStore((s) => s.log)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  const palette: Record<string, string> = {
    info: 'text-muted-foreground',
    warn: 'text-amber-600 dark:text-amber-400',
    error: 'text-rose-600 dark:text-rose-400',
    success: 'text-emerald-600 dark:text-emerald-400',
  }

  const bgPalette: Record<string, string> = {
    info: '',
    warn: 'bg-amber-50/30 dark:bg-amber-950/10',
    error: 'bg-rose-50/30 dark:bg-rose-950/10',
    success: 'bg-emerald-50/30 dark:bg-emerald-950/10',
  }

  const levelIcons: Record<string, React.ReactNode> = {
    info: <CircleDot className="h-2.5 w-2.5 text-muted-foreground/50" />,
    warn: <span className="h-2.5 w-2.5 rounded-full bg-amber-400 dark:bg-amber-500 shrink-0" />,
    error: <XCircle className="h-2.5 w-2.5 text-rose-400 shrink-0" />,
    success: <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400 shrink-0" />,
  }

  const levelBadge: Record<string, string> = {
    info: 'border-muted-foreground/30 text-muted-foreground',
    warn: 'border-amber-300 text-amber-600 dark:border-amber-700 dark:text-amber-400',
    error: 'border-rose-300 text-rose-600 dark:border-rose-700 dark:text-rose-400',
    success: 'border-emerald-300 text-emerald-600 dark:border-emerald-700 dark:text-emerald-400',
  }

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="max-h-72 px-4 pb-4 font-mono text-[11px] leading-relaxed">
        {log.length === 0 ? (
          <div className="py-8 text-center">
            <Terminal className="mx-auto mb-2 h-5 w-5 text-muted-foreground/30" />
            <p className="text-xs text-muted-foreground">Logs will stream here during download.</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {log.map((e) => {
              const isLong = e.message.length > 120
              const isCollapsed = collapsed[e.id] ?? (isLong ? true : false)

              return (
                <motion.div
                  key={e.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className={`flex gap-2 border-b border-border/50 py-1.5 ${bgPalette[e.level] || ''}`}
                >
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {new Date(e.ts).toLocaleTimeString([], { hour12: false })}
                  </span>
                  <span className="shrink-0">{levelIcons[e.level] || levelIcons.info}</span>
                  <Badge variant="outline" className={`shrink-0 text-[8px] h-4 px-1 ${levelBadge[e.level] || levelBadge.info}`}>
                    {e.level}
                  </Badge>
                  <span className={`flex-1 ${palette[e.level] || 'text-muted-foreground'} ${isCollapsed && isLong ? 'truncate' : ''}`}>
                    {isCollapsed && isLong ? e.message.slice(0, 100) + '…' : e.message}
                  </span>
                  {isLong && (
                    <button
                      onClick={() => toggleCollapse(e.id)}
                      className="shrink-0 grid h-4 w-4 place-items-center rounded text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {isCollapsed ? <ChevronDown className="h-2.5 w-2.5" /> : <ChevronUp className="h-2.5 w-2.5" />}
                    </button>
                  )}
                </motion.div>
              )
            })}
          </AnimatePresence>
        )}
      </div>
    </ScrollArea>
  )
}

function useElapsed(startedAt: number | null, running: boolean) {
  const [, force] = useState(0)
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => force((n) => n + 1), 500)
    return () => clearInterval(id)
  }, [running])
  return useMemo(() => {
    if (!startedAt) return 0
    return (useDownloadStore.getState().finishedAt ?? Date.now()) - startedAt
  }, [startedAt, running])
}
