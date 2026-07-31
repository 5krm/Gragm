'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Gauge,
  Clock,
  Activity,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Layers,
  Image as ImageIcon,
} from 'lucide-react'
import { useDownloadStore } from '@/lib/store'
import { formatDuration } from '@/lib/format'

/** A floating, sticky bottom bar that shows live download progress even when
 *  the user has scrolled away from the ProgressPanel. Clean solid-color design.
 *
 *  Hidden when idle. Auto-hides 6s after completion.
 */
export function GlobalProgressOverlay() {
  const isDownloading = useDownloadStore((s) => s.isDownloading)
  const chapters = useDownloadStore((s) => s.chapters)
  const queueTotal = useDownloadStore((s) => s.queueTotal)
  const startedAt = useDownloadStore((s) => s.startedAt)
  const finishedAt = useDownloadStore((s) => s.finishedAt)
  const summary = useDownloadStore((s) => s.summary)
  const cancelDownload = useDownloadStore((s) => s.cancelDownload)
  const connected = useDownloadStore((s) => s.connected)

  const [, force] = useState(0)
  const [hidden, setHidden] = useState(false)

  // Force re-render every 1s while downloading (for elapsed time + ETA)
  useEffect(() => {
    if (!isDownloading) return
    const id = setInterval(() => force((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [isDownloading])

  // Auto-hide 6s after completion
  useEffect(() => {
    if (isDownloading) {
      setHidden(false)
      return
    }
    if (!finishedAt) return
    const id = setTimeout(() => setHidden(true), 6000)
    return () => clearTimeout(id)
  }, [isDownloading, finishedAt])

  const done = chapters.filter((c) => c.status === 'done').length
  const failed = chapters.filter((c) => c.status === 'failed').length
  const active = chapters.find((c) => c.status === 'active')
  const overallPct = queueTotal > 0 ? Math.round(((done + failed) / queueTotal) * 100) : 0
  const totalImages = chapters.reduce((s, c) => s + (c.downloaded || 0), 0)
  const elapsed = startedAt ? (finishedAt ?? Date.now()) - startedAt : 0
  const speed = elapsed > 0 ? totalImages / (elapsed / 1000) : 0

  // ETA: based on remaining chapters × avg chapter time
  const completedDurations = chapters
    .filter((c) => c.status === 'done' && c.durationMs)
    .map((c) => c.durationMs as number)
  const avgChapterMs = completedDurations.length
    ? completedDurations.reduce((s, d) => s + d, 0) / completedDurations.length
    : 0
  const remaining = Math.max(0, queueTotal - done - failed)
  const etaMs = avgChapterMs > 0 ? remaining * avgChapterMs : 0

  // Don't render if no relevant state or user dismissed
  const showBar =
    !hidden &&
    connected &&
    (isDownloading || (summary && finishedAt && Date.now() - finishedAt < 6000))

  if (!showBar) return null

  const isComplete = !isDownloading && summary

  return (
    <AnimatePresence>
      <motion.div
        key="global-overlay"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3 sm:px-6 sm:pb-4 pointer-events-none"
      >
        <div className="pointer-events-auto mx-auto max-w-5xl overflow-hidden rounded-lg border border-border bg-background shadow-lg">
          <div className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
            {/* Progress ring */}
            <ProgressRing pct={overallPct} isComplete={isComplete} />

            {/* Center: title + meta */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {isComplete ? (
                  summary!.failed > 0 ? (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  )
                ) : (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
                )}
                <span className="truncate text-sm font-semibold text-foreground">
                  {isComplete
                    ? summary!.failed > 0
                      ? `Completed with ${summary!.failed} failure(s)`
                      : 'Download complete'
                    : active
                      ? active.chapterTitle
                      : 'Preparing download…'}
                </span>
              </div>
              {/* Sub-meta: pages / speed / eta */}
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Layers className="h-3 w-3" />
                  <span className="font-mono tabular-nums">
                    {done + failed}/{queueTotal}
                  </span>
                  chapters
                </span>
                <span className="inline-flex items-center gap-1">
                  <ImageIcon className="h-3 w-3" />
                  <span className="font-mono tabular-nums">{totalImages}</span>
                  pages
                </span>
                {speed > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Gauge className="h-3 w-3" />
                    <span className="font-mono tabular-nums">{speed.toFixed(1)}</span>
                    img/s
                  </span>
                )}
                {isDownloading && elapsed > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span className="font-mono tabular-nums">{formatDuration(elapsed)}</span>
                    elapsed
                  </span>
                )}
                {isDownloading && etaMs > 0 && (
                  <span className="inline-flex items-center gap-1 font-medium text-foreground">
                    <Activity className="h-3 w-3" />
                    <span className="font-mono tabular-nums">~{formatDuration(etaMs)}</span>
                    left
                  </span>
                )}
                {isComplete && summary && (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {summary.success} ok
                    {summary!.failed > 0 && (
                      <span className="ml-1 text-rose-600 dark:text-rose-400">
                        · {summary.failed} failed
                      </span>
                    )}
                    <span className="ml-1 text-muted-foreground">
                      · {formatDuration(summary.durationMs)}
                    </span>
                  </span>
                )}
              </div>
              {/* Mini progress bar */}
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex shrink-0 items-center gap-2">
              {isDownloading ? (
                <button
                  onClick={cancelDownload}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                  title="Cancel download"
                >
                  <X className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Cancel</span>
                </button>
              ) : (
                <button
                  onClick={() => setHidden(true)}
                  className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  title="Dismiss"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}

/** A circular progress indicator with percentage in the middle. */
function ProgressRing({ pct, isComplete }: { pct: number; isComplete: boolean }) {
  const size = 44
  const stroke = 4
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c - (pct / 100) * c
  const ringColor = isComplete ? '#10b981' : 'currentColor'
  return (
    <div className="relative shrink-0 text-primary" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ringColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="text-[11px] font-bold tabular-nums text-foreground">{pct}%</span>
      </div>
    </div>
  )
}
