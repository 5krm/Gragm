'use client'

import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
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
  Copy,
  Eye,
  EyeOff,
  Sparkles,
  PartyPopper,
  Images,
  Columns3,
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
import { useTheme } from 'next-themes'
import {
  staggerContainer,
  fadeUp,
  slideInTop,
  fadeIn,
  scaleIn,
  EASE_OUT,
} from '@/lib/motion'

/** Relative time formatter for log timestamps */
function relativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts)
  const s = Math.floor(diff / 1000)
  if (s < 5) return 'now'
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  return `${h}h ago`
}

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
  const { resolvedTheme } = useTheme()

  const elapsed = useElapsed(startedAt, isDownloading)

  const totalImages = chapters.reduce((s, c) => s + (c.downloaded || 0), 0)
  const estimatedSpeed = elapsed > 0 ? totalImages / (elapsed / 1000) : 0
  const speedHistory = useSpeedHistory(estimatedSpeed, isDownloading, startedAt)
  const isDark = resolvedTheme === 'dark'

  const [viewMode, setViewMode] = useState<'list' | 'timeline'>('list')
  const [logVisible, setLogVisible] = useState(true)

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

  // ETA calculation
  const eta = useMemo(() => {
    if (!isDownloading || estimatedSpeed <= 0) return null
    const avgImageCount = chapters.filter((c) => c.status === 'done' && c.imageCount > 0).length > 0
      ? chapters.filter((c) => c.status === 'done' && c.imageCount > 0).reduce((s, c) => s + c.imageCount, 0) /
        chapters.filter((c) => c.status === 'done' && c.imageCount > 0).length
      : 30 // fallback default
    const remainingImages = chapters.reduce((s, c) => {
      if (c.status === 'done' || c.status === 'failed') return s
      if (c.status === 'active') return s + (c.imageCount - c.downloaded)
      return s + (c.imageCount || avgImageCount)
    }, 0)
    if (remainingImages <= 0) return null
    const remainingSeconds = remainingImages / estimatedSpeed
    return formatDuration(remainingSeconds * 1000)
  }, [isDownloading, estimatedSpeed, chapters])

  // Check if just completed (for celebration)
  const justCompleted = summary && finishedAt && (Date.now() - finishedAt) < 6000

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
          {/* Log visibility toggle */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 w-8 p-0 text-muted-foreground"
                  onClick={() => setLogVisible(!logVisible)}
                >
                  {logVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {logVisible ? 'Hide log panel' : 'Show log panel'}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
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
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Button
                    size="sm"
                    className="h-8 gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-600 dark:to-orange-600 text-white text-xs shadow-md shadow-amber-500/20 hover:shadow-lg hover:shadow-amber-500/30 hover:from-amber-600 hover:to-orange-600 dark:hover:from-amber-500 dark:hover:to-orange-500"
                    onClick={onRetry}
                    disabled={!connected}
                    title={`Retry ${failed} failed chapter(s)`}
                  >
                    <motion.span
                      animate={canRetry ? { rotate: [0, 360] } : {}}
                      transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </motion.span>
                    Retry {failed} failed
                  </Button>
                </motion.div>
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

      {/* Celebration animation when download completes */}
      <AnimatePresence>
        {justCompleted && (
          <motion.div
            key="celebration-banner"
            initial={{ opacity: 0, y: -30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95, transition: { duration: 0.4 } }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
            className="relative overflow-hidden border-b border-emerald-200/40 dark:border-emerald-800/40 bg-gradient-to-r from-emerald-50/80 via-rose-50/50 to-pink-50/40 dark:from-emerald-950/40 dark:via-rose-950/30 dark:to-pink-950/20 p-4"
          >
            {/* Shimmer overlay */}
            <div className="absolute inset-0 shimmer-bg" />
            {/* Sparkle particles */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              {[...Array(6)].map((_, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0, x: 0, y: 0 }}
                  animate={{
                    opacity: [0, 1, 0],
                    scale: [0, 1.2, 0.8],
                    x: [0, (i % 2 === 0 ? -1 : 1) * (20 + i * 8)],
                    y: [0, -(10 + i * 6)],
                  }}
                  transition={{ duration: 1.5, delay: i * 0.15, repeat: 2, repeatDelay: 0.5 }}
                  className="absolute left-1/2 top-1/2 h-2 w-2 rounded-full bg-amber-400 dark:bg-amber-300 shadow-sm"
                  style={{ marginLeft: `${-10 + i * 4}px` }}
                />
              ))}
            </div>
            <div className="relative flex items-center gap-3">
              <motion.div
                animate={{ rotate: [0, 20, -10, 15, 0], scale: [1, 1.15, 1, 1.08, 1] }}
                transition={{ duration: 2, ease: 'easeInOut' }}
                className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-500 text-white shadow-lg shadow-emerald-500/30 ring-2 ring-emerald-300/40 dark:ring-emerald-700/40"
              >
                <PartyPopper className="h-6 w-6" />
              </motion.div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  Download complete!
                  <motion.span
                    animate={{ scale: [1, 1.3, 1], opacity: [1, 0.6, 1] }}
                    transition={{ duration: 0.8, repeat: 4 }}
                  >
                    <Sparkles className="h-4 w-4 text-amber-500" />
                  </motion.span>
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {summary?.success} ok · {summary?.totalImages} images · {formatDuration(summary?.durationMs || 0)} · {summary?.avgSpeed?.toFixed(1)} img/s
                </div>
              </div>
              {canRetry && (
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="ml-auto">
                  <Button
                    size="sm"
                    className="h-7 gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-600 dark:to-orange-600 text-white text-[11px] shadow-md shadow-amber-500/20"
                    onClick={onRetry}
                    disabled={!connected}
                  >
                    <motion.span
                      animate={{ rotate: [0, 360] }}
                      transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                    >
                      <RotateCw className="h-3 w-3" />
                    </motion.span>
                    Retry {failed} failed
                  </Button>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stat strip — with animated value transitions and pulsing clock */}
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
          icon={
            isDownloading ? (
              <motion.span
                animate={{ scale: [1, 1.2, 1], opacity: [1, 0.7, 1] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              >
                <Clock className="h-3 w-3" />
              </motion.span>
            ) : (
              <Clock className="h-3 w-3" />
            )
          }
          accent="slate"
        />
        {/* Speed stat with inline sparkline */}
        <motion.div
          variants={fadeUp}
          className="flex flex-col items-start gap-2 bg-card p-3 dark:bg-emerald-950/10"
          layout
          transition={{ layout: { duration: 0.35, ease: EASE_OUT } }}
        >
          <div className="flex items-center gap-2">
            <span className={`grid h-7 w-7 place-items-center rounded-md ${isDownloading ? 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/50' : 'text-muted-foreground bg-muted'}`}>
              <Gauge className="h-3 w-3" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Speed
              </div>
              <motion.div
                className="truncate text-sm font-bold tabular-nums text-foreground"
                layout
                transition={{ duration: 0.35, ease: EASE_OUT }}
                key={estimatedSpeed > 0 ? `${estimatedSpeed.toFixed(1)} img/s` : '—'}
              >
                {estimatedSpeed > 0 ? `${estimatedSpeed.toFixed(1)} img/s` : '—'}
              </motion.div>
            </div>
            {/* Inline sparkline next to speed stat */}
            <AnimatePresence>
              {speedHistory.length >= 2 && (
                <SpeedSparkline data={speedHistory} isActive={isDownloading} isDark={isDark} />
              )}
            </AnimatePresence>
          </div>
        </motion.div>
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

        {/* Active chapter with progress ring and mini bar */}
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
      <div className={`grid min-h-0 flex-1 grid-cols-1 ${logVisible ? 'lg:grid-cols-2' : ''}`}>
        <div className={`border-b border-border/50 ${logVisible ? 'lg:border-b-0 lg:border-r' : ''}`}>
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

        {/* Terminal-style log viewer */}
        {logVisible && (
          <div className="flex min-h-0 flex-col">
            <div className="flex items-center justify-between px-4 py-2 bg-gray-950 dark:bg-gray-900 border-b border-gray-800 dark:border-gray-700/50">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-gray-400">
                <Terminal className="h-3 w-3 text-emerald-400" />
                <span className="text-emerald-400">Log</span>
                <span className="text-gray-500 font-mono text-[10px] normal-case tracking-normal">{log.length} entries</span>
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 gap-1 px-2 text-[10px] text-gray-500 hover:text-gray-300 hover:bg-gray-800/50"
                  onClick={copyLog}
                >
                  <Copy className="h-3 w-3" /> Copy
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 gap-1 px-2 text-[10px] text-gray-500 hover:text-rose-400 hover:bg-gray-800/50"
                  onClick={clearLog}
                >
                  <Trash2 className="h-3 w-3" /> Clear
                </Button>
              </div>
            </div>
            <TerminalLogFeed />
          </div>
        )}
      </div>

      {/* Summary footer */}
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
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="ml-auto">
                <Button
                  size="sm"
                  className="h-7 gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-600 dark:to-orange-600 text-white text-[11px] shadow-md shadow-amber-500/20 hover:shadow-lg hover:shadow-amber-500/30"
                  onClick={onRetry}
                  disabled={!connected}
                >
                  <motion.span
                    animate={{ rotate: [0, 360] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                  >
                    <RotateCw className="h-3 w-3" />
                  </motion.span>
                  Retry {failed} failed
                </Button>
              </motion.div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  )
}

/* ─── Copy log to clipboard ─── */
function copyLog() {
  const logEntries = useDownloadStore.getState().log
  const text = logEntries.map((e) =>
    `[${new Date(e.ts).toLocaleTimeString([], { hour12: false })}] [${e.level.toUpperCase()}] ${e.message}`
  ).join('\n')
  navigator.clipboard.writeText(text).catch(() => {
    // fallback: create textarea
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
  })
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
  const statBg = {
    rose: 'dark:bg-rose-950/10',
    amber: 'dark:bg-amber-950/10',
    emerald: 'dark:bg-emerald-950/10',
    violet: 'dark:bg-violet-950/10',
    slate: '',
  }[accent]
  return (
    <motion.div
      variants={fadeUp}
      className={`flex items-center gap-2 bg-card p-3 ${statBg}`}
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

/* ─── Chapter row in list mode — enhanced with mini progress bar + expand toggle ─── */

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
  const [expanded, setExpanded] = useState(false)

  // State-specific styling with better visual differentiation
  const rowBg =
    c.status === 'done'
      ? 'bg-gradient-to-r from-emerald-50/30 to-emerald-50/10 dark:from-emerald-950/20 dark:to-emerald-950/5'
      : c.status === 'failed'
        ? 'bg-gradient-to-r from-rose-50/30 to-red-50/10 dark:from-rose-950/20 dark:to-red-950/5'
        : c.status === 'active'
          ? 'bg-gradient-to-r from-rose-50/40 to-pink-50/20 dark:from-rose-950/30 dark:to-pink-950/15'
          : 'bg-gradient-to-r from-gray-50/10 to-transparent dark:from-gray-950/5 dark:to-transparent'

  const borderColor =
    c.status === 'done' ? 'border-l-emerald-400 dark:border-l-emerald-500'
    : c.status === 'failed' ? 'border-l-rose-400 dark:border-l-rose-500'
    : c.status === 'active' ? 'border-l-rose-500 dark:border-l-rose-400'
    : 'border-l-gray-300 dark:border-l-gray-600'

  const progressPct = c.imageCount ? (c.downloaded / c.imageCount) * 100 : 0

  // Mini progress bar color based on status
  const miniBarColor = c.status === 'active'
    ? 'from-rose-500 to-pink-500 dark:from-rose-400 dark:to-pink-400'
    : c.status === 'done'
      ? 'from-emerald-500 to-emerald-400 dark:from-emerald-400 dark:to-emerald-300'
      : c.status === 'failed'
        ? 'from-rose-500 to-red-500 dark:from-rose-400 dark:to-red-400'
        : 'from-gray-400 to-gray-300 dark:from-gray-500 dark:to-gray-400'

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={`group relative flex flex-col border-l-[3px] ${borderColor} ${rowBg}`}
    >
      {/* Main row content */}
      <div className="flex items-center gap-3 px-4 py-2.5">
        {/* Status icon or progress ring */}
        {c.status === 'active' ? (
          <ProgressRing
            progress={progressPct}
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
            c.status === 'active' ? 'text-rose-800 dark:text-rose-200' :
            'text-muted-foreground'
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
          {/* Mini progress bar */}
          {(c.status === 'active' || (c.status === 'done' && progressPct > 0)) && (
            <div className="mt-1.5 h-1 w-full rounded-full bg-muted/40 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.5, ease: EASE_OUT }}
                className={`h-full rounded-full bg-gradient-to-r ${miniBarColor}`}
              />
            </div>
          )}
          {c.status === 'failed' && progressPct > 0 && (
            <div className="mt-1.5 h-1 w-full rounded-full bg-muted/40 overflow-hidden">
              <div className={`h-full rounded-full bg-gradient-to-r ${miniBarColor}`} style={{ width: `${progressPct}%` }} />
            </div>
          )}
        </div>

        {/* Expand toggle button (only for active chapters with image detail) */}
        {c.status === 'active' && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="shrink-0 grid h-6 w-6 place-items-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent/30 transition-colors"
            title={expanded ? 'Collapse details' : 'Expand details'}
          >
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        )}

        {/* Prominent retry button for failed chapters */}
        {c.status === 'failed' && !isDownloading && (
          <motion.div whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}>
            <motion.button
              onClick={() => retryChapter(c.index)}
              disabled={!connected}
              title={`Retry "${c.chapterTitle}"`}
              className="flex h-7 items-center gap-1 rounded-md bg-gradient-to-r from-amber-100 to-orange-100 text-amber-700 px-2 opacity-70 transition-all hover:opacity-100 hover:shadow-md hover:shadow-amber-500/10 group-hover:opacity-100 dark:from-amber-950/60 dark:to-orange-950/40 dark:text-amber-400 dark:hover:shadow-amber-500/20 disabled:cursor-not-allowed disabled:opacity-30 ring-1 ring-amber-200/60 dark:ring-amber-800/40"
            >
              <motion.span
                animate={{ rotate: [0, 360] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
              >
                <RotateCw className="h-3 w-3" />
              </motion.span>
              <span className="text-[10px] font-bold">Retry</span>
            </motion.button>
          </motion.div>
        )}
        {c.status === 'done' && c.downloadId && (
          <a
            href={`/api/downloads/${c.downloadId}/file`}
            className="rounded-md bg-rose-100 dark:bg-rose-950/50 px-2 py-1 text-[10px] font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-200 dark:hover:bg-rose-900/50 transition-colors ring-1 ring-rose-200/40 dark:ring-rose-800/40"
          >
            {(c as any).format || 'PDF'}
          </a>
        )}
      </div>

      {/* Expanded image progress detail for active chapters */}
      <AnimatePresence>
        {expanded && c.status === 'active' && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-2.5 pt-1 border-t border-border/30 bg-rose-50/10 dark:bg-rose-950/10">
              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mb-1">
                <Images className="h-3 w-3 text-rose-500 dark:text-rose-400" />
                <span className="font-semibold">Image Progress</span>
              </div>
              {/* Visual progress indicator: individual page dots */}
              <div className="flex flex-wrap gap-1">
                {Array.from({ length: c.imageCount }, (_, i) => (
                  <div
                    key={i}
                    className={`h-1.5 w-1.5 rounded-full transition-colors duration-200 ${
                      i < c.downloaded
                        ? 'bg-emerald-500 dark:bg-emerald-400'
                        : i < c.downloaded + c.failed
                          ? 'bg-rose-500 dark:bg-rose-400'
                          : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  />
                ))}
              </div>
              <div className="mt-1 flex items-center gap-2 text-[9px] text-muted-foreground font-mono tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400">{c.downloaded} done</span>
                {c.failed > 0 && <span className="text-rose-500 dark:text-rose-400">{c.failed} fail</span>}
                <span>{c.imageCount - c.downloaded - c.failed} remaining</span>
                <span className="text-rose-600 dark:text-rose-400">{progressPct.toFixed(1)}%</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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

            const progressPct = c.imageCount ? (c.downloaded / c.imageCount) * 100 : 0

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
                            className="flex items-center gap-0.5 rounded bg-gradient-to-r from-amber-100 to-orange-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 hover:from-amber-200 hover:to-orange-200 dark:from-amber-950/50 dark:to-orange-950/30 dark:text-amber-400 dark:hover:from-amber-900/50 dark:hover:to-orange-900/30 ring-1 ring-amber-200/50 dark:ring-amber-800/40"
                          >
                            <RotateCw className="h-2 w-2" /> Retry
                          </motion.button>
                        )}
                      </>
                    )}
                    {c.status === 'pending' && <span>Queued</span>}
                  </div>
                  {/* Mini progress bar in timeline view for active chapters */}
                  {c.status === 'active' && (
                    <div className="mt-1 h-1 w-3/4 rounded-full bg-rose-200/50 dark:bg-rose-950/30 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${progressPct}%` }}
                        transition={{ duration: 0.5, ease: EASE_OUT }}
                        className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-500 dark:from-rose-400 dark:to-pink-400"
                      />
                    </div>
                  )}
                  {c.status === 'done' && (
                    <div className="mt-1 h-1 w-3/4 rounded-full bg-emerald-200/50 dark:bg-emerald-950/30 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 dark:from-emerald-400 dark:to-emerald-300" style={{ width: '100%' }} />
                    </div>
                  )}
                </div>

                {/* Download badge for done */}
                {c.status === 'done' && c.downloadId && (
                  <a
                    href={`/api/downloads/${c.downloadId}/file`}
                    className="shrink-0 rounded bg-emerald-100 dark:bg-emerald-950/50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-200/40 dark:ring-emerald-800/40"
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
  return <div className="h-4 w-4 shrink-0 rounded-full border-2 border-gray-300 dark:border-gray-600" />
}

/* ─── Terminal-style Log Feed ─── */

function TerminalLogFeed() {
  const log = useDownloadStore((s) => s.log)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom on new entries
  useEffect(() => {
    if (scrollRef.current) {
      const el = scrollRef.current
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    }
  }, [log.length])

  // Terminal color palette: green for success, red for error, amber for warning, blue/cyan for info
  const terminalPalette: Record<string, string> = {
    info: 'text-cyan-400 dark:text-cyan-300',
    warn: 'text-amber-400 dark:text-amber-300',
    error: 'text-red-400 dark:text-red-300',
    success: 'text-green-400 dark:text-green-300',
  }

  const terminalBg: Record<string, string> = {
    info: '',
    warn: 'bg-amber-900/20 dark:bg-amber-800/10',
    error: 'bg-red-900/20 dark:bg-red-800/10',
    success: 'bg-green-900/20 dark:bg-green-800/10',
  }

  const terminalPrefix: Record<string, string> = {
    info: 'INF',
    warn: 'WRN',
    error: 'ERR',
    success: 'OK ',
  }

  const terminalPrefixColor: Record<string, string> = {
    info: 'text-cyan-500 dark:text-cyan-400 bg-cyan-900/30 dark:bg-cyan-800/20',
    warn: 'text-amber-500 dark:text-amber-400 bg-amber-900/30 dark:bg-amber-800/20',
    error: 'text-red-500 dark:text-red-400 bg-red-900/30 dark:bg-red-800/20',
    success: 'text-green-500 dark:text-green-400 bg-green-900/30 dark:bg-green-800/20',
  }

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  // Update relative timestamps periodically
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 5000)
    return () => clearInterval(id)
  }, [])

  return (
    <ScrollArea className="min-h-0 flex-1">
      <div
        ref={scrollRef}
        className="max-h-72 px-3 pb-3 pt-2 font-mono text-[11px] leading-relaxed bg-gray-950 dark:bg-gray-900/95 text-gray-300 dark:text-gray-200 ring-1 ring-inset ring-gray-800/40 dark:ring-gray-700/30"
        style={{ scrollBehavior: 'smooth' }}
      >
        {/* Terminal header decoration */}
        {log.length > 0 && (
          <div className="flex items-center gap-2 mb-2 text-[9px] text-gray-500 select-none">
            <span className="text-emerald-400">$</span>
            <span className="text-gray-400">manga-grabber --stream</span>
            <span className="text-gray-600">·</span>
            <span className="text-gray-500">{log.length} log entries</span>
          </div>
        )}
        {log.length === 0 ? (
          <div className="py-6 text-center">
            <Terminal className="mx-auto mb-2 h-5 w-5 text-gray-600" />
            <p className="text-xs text-gray-500">Logs will stream here during download.</p>
            <p className="text-[10px] text-gray-600 mt-1">$ waiting for input...</p>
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
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className={`flex gap-1.5 border-b border-gray-800/40 dark:border-gray-700/30 py-1 ${terminalBg[e.level] || ''}`}
                >
                  {/* Relative timestamp */}
                  <span className="shrink-0 text-gray-500 tabular-nums text-[10px]" key={tick}>
                    {relativeTime(e.ts)}
                  </span>
                  {/* Level prefix badge */}
                  <span className={`shrink-0 rounded px-1 text-[9px] font-bold ${terminalPrefixColor[e.level] || terminalPrefixColor.info}`}>
                    {terminalPrefix[e.level] || 'INF'}
                  </span>
                  {/* Message */}
                  <span className={`flex-1 ${terminalPalette[e.level] || 'text-gray-400'} ${isCollapsed && isLong ? 'truncate' : ''}`}>
                    {isCollapsed && isLong ? e.message.slice(0, 100) + '…' : e.message}
                  </span>
                  {/* Expand/collapse toggle */}
                  {isLong && (
                    <button
                      onClick={() => toggleCollapse(e.id)}
                      className="shrink-0 grid h-4 w-4 place-items-center rounded text-gray-500 hover:text-gray-300 transition-colors"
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
    const id = setInterval(() => force((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [running])
  return useMemo(() => {
    if (!startedAt) return 0
    return (useDownloadStore.getState().finishedAt ?? Date.now()) - startedAt
  }, [startedAt, running])
}

/** Hook that collects speed samples every 2 seconds during active download */
function useSpeedHistory(speed: number, isDownloading: boolean, startedAt: number | null) {
  const [history, setHistory] = useState<number[]>([])
  const [prevStartedAt, setPrevStartedAt] = useState<number | null>(null)
  const [prevIsDownloading, setPrevIsDownloading] = useState(false)
  const speedRef = useRef(speed)

  // Reset state during render when download session changes (React-supported pattern)
  // See: https://react.dev/learn/you-might-not-need-an-effect#adjusting-state-when-a-prop-changes
  if (startedAt !== prevStartedAt && startedAt !== null) {
    setPrevStartedAt(startedAt)
    setHistory([])
  }
  if (isDownloading && !prevIsDownloading) {
    setPrevIsDownloading(true)
    setHistory([])
  }
  if (!isDownloading && prevIsDownloading) {
    setPrevIsDownloading(false)
  }

  // Keep speed ref updated via effect (avoids ref update during render)
  useEffect(() => {
    speedRef.current = speed
  }, [speed])

  // Sample speed every 2 seconds during active download
  useEffect(() => {
    if (!isDownloading) return
    const id = setInterval(() => {
      const currentSpeed = speedRef.current
      setHistory((prev) => {
        const next = [...prev, currentSpeed]
        return next.length > 30 ? next.slice(next.length - 30) : next
      })
    }, 2000)
    return () => clearInterval(id)
  }, [isDownloading])

  return history
}

/** Generate a smooth SVG path using Catmull-Rom → cubic bezier conversion */
function sparklinePath(data: number[], width: number, height: number, padding = 1): {
  line: string
  area: string
} {
  if (data.length < 2) return { line: '', area: '' }

  const max = Math.max(...data, 0.1)
  const min = Math.min(...data, 0)
  const range = max - min || 1

  // Map data to x,y coordinates
  const points = data.map((v, i) => ({
    x: padding + (i / (data.length - 1)) * (width - 2 * padding),
    y: padding + (height - 2 * padding) - ((v - min) / range) * (height - 2 * padding),
  }))

  // Build smooth path using Catmull-Rom → Bezier conversion
  const segments: string[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(points.length - 1, i + 2)]

    // Catmull-Rom tangent → bezier control points
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6

    segments.push(`C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`)
  }

  const line = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)} ${segments.join(' ')}`
  const lastPoint = points[points.length - 1]
  const area = `${line} L ${lastPoint.x.toFixed(1)},${(height - padding).toFixed(1)} L ${points[0].x.toFixed(1)},${(height - padding).toFixed(1)} Z`

  return { line, area }
}

/** Mini sparkline chart showing download speed over time */
function SpeedSparkline({
  data,
  isActive,
  isDark,
}: {
  data: number[]
  isActive: boolean
  isDark: boolean
}) {
  if (data.length < 2) return null

  const w = 80
  const h = 24
  const { line, area } = sparklinePath(data, w, h)

  const gradientId = 'speed-sparkline-gradient'

  // Theme-aware colors: rose-500/pink-500 for light, rose-400/pink-400 for dark
  const strokeColor = isDark ? '#fb7185' : '#f43f5e'
  const gradTop = isDark ? '#fb7185' : '#f43f5e'
  const gradBot = isDark ? '#f472b6' : '#ec4899'

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            className={`relative hidden sm:flex items-center ${isActive ? 'sparkline-shimmer' : ''}`}
            style={{ width: w, height: h }}
          >
            <svg
              width={w}
              height={h}
              viewBox={`0 0 ${w} ${h}`}
              className="overflow-visible"
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={gradTop} stopOpacity="0.35" />
                  <stop offset="100%" stopColor={gradBot} stopOpacity="0.05" />
                </linearGradient>
              </defs>
              {/* Fill area under the curve */}
              <path d={area} fill={`url(#${gradientId})`} />
              {/* The sparkline line itself */}
              <path
                d={line}
                fill="none"
                stroke={strokeColor}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          {data.length > 0 && `Speed trend: ${data[data.length - 1].toFixed(1)} img/s`}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
