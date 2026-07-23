'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Download,
  Gauge,
  Clock,
  Activity,
  CheckCircle2,
  AlertCircle,
  Rocket,
  Layers,
  Image as ImageIcon,
} from 'lucide-react'
import { useDownloadStore } from '@/lib/store'
import { formatDuration } from '@/lib/format'

/** A floating, sticky bottom bar that shows live download progress even when
 *  the user has scrolled away from the ProgressPanel. Includes:
 *  - Overall progress ring + percentage
 *  - Current chapter title + page x/y
 *  - Live elapsed time + ETA
 *  - Mini sparkline of speed (img/s over last 30 samples)
 *  - Cancel button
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

  // Force re-render every 500ms while downloading (for elapsed time + ETA)
  useEffect(() => {
    if (!isDownloading) return
    const id = setInterval(() => force((n) => n + 1), 500)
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
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 80, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
        className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3 sm:px-6 sm:pb-4 pointer-events-none"
      >
        <div className="pointer-events-auto mx-auto max-w-5xl overflow-hidden rounded-2xl border border-border/60 bg-background/95 shadow-2xl shadow-rose-500/10 backdrop-blur-xl ring-1 ring-rose-500/10">
          {/* Top accent line */}
          <div className="h-0.5 bg-gradient-to-r from-rose-500 via-pink-500 to-violet-500" />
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
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                    className="shrink-0"
                  >
                    <Rocket className="h-3.5 w-3.5 text-rose-500" />
                  </motion.span>
                )}
                <span className="truncate text-sm font-bold text-foreground">
                  {isComplete
                    ? summary!.failed > 0
                      ? `Completed with ${summary!.failed} failure(s)`
                      : 'Download complete!'
                    : active
                      ? active.chapterTitle
                      : 'Preparing download…'}
                </span>
              </div>
              {/* Sub-meta: pages / speed / eta */}
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Layers className="h-3 w-3" />
                  <span className="font-mono tabular-nums">
                    {done + failed}/{queueTotal}
                  </span>
                  chapters
                </span>
                <span className="flex items-center gap-1">
                  <ImageIcon className="h-3 w-3" />
                  <span className="font-mono tabular-nums">{totalImages}</span>
                  pages
                </span>
                {speed > 0 && (
                  <span className="flex items-center gap-1">
                    <Gauge className="h-3 w-3" />
                    <span className="font-mono tabular-nums">{speed.toFixed(1)}</span>
                    img/s
                  </span>
                )}
                {isDownloading && elapsed > 0 && (
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span className="font-mono tabular-nums">{formatDuration(elapsed)}</span>
                    elapsed
                  </span>
                )}
                {isDownloading && etaMs > 0 && (
                  <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
                    <Activity className="h-3 w-3" />
                    <span className="font-mono tabular-nums">~{formatDuration(etaMs)}</span>
                    left
                  </span>
                )}
                {isComplete && summary && (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    ✓ {summary.success} ok
                    {summary!.failed > 0 && (
                      <span className="ml-1 text-rose-600 dark:text-rose-400">
                        · ✗ {summary.failed} failed
                      </span>
                    )}
                    <span className="ml-1 text-muted-foreground">
                      · {formatDuration(summary.durationMs)}
                    </span>
                  </span>
                )}
              </div>
              {/* Mini progress bar (mobile-friendly) */}
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-500"
                  initial={false}
                  animate={{ width: `${overallPct}%` }}
                  transition={{ duration: 0.4, ease: 'easeOut' }}
                />
              </div>
            </div>

            {/* Sparkline (desktop only) */}
            {!isComplete && (
              <div className="hidden shrink-0 sm:block">
                <SpeedSparkline active={!!active} />
              </div>
            )}

            {/* Action buttons */}
            <div className="flex shrink-0 items-center gap-2">
              {isDownloading ? (
                <motion.button
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={cancelDownload}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm shadow-rose-500/30 hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600"
                  title="Cancel download"
                >
                  <X className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Cancel</span>
                </motion.button>
              ) : (
                <motion.button
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setHidden(true)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                  title="Dismiss"
                >
                  <X className="h-4 w-4" />
                </motion.button>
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
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted/40"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={isComplete ? '#10b981' : 'url(#ring-gradient)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        />
        <defs>
          <linearGradient id="ring-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="text-[11px] font-bold tabular-nums text-foreground">{pct}%</span>
      </div>
    </div>
  )
}

/** Mini sparkline showing recent image-download speed.
 *  Tracks (downloaded, ts) deltas and renders a tiny SVG polyline. */
function SpeedSparkline({ active }: { active: boolean }) {
  const [samples, setSamples] = useState<{ ts: number; total: number }[]>([])
  const [, force] = useState(0)

  useEffect(() => {
    if (!active) return
    const id = setInterval(() => {
      const total = useDownloadStore
        .getState()
        .chapters.reduce((s, c) => s + (c.downloaded || 0), 0)
      const now = Date.now()
      setSamples((prev) => {
        const lastSample = prev[prev.length - 1]
        if (!lastSample || now - lastSample.ts >= 500) {
          const next = [...prev, { ts: now, total }]
          if (next.length > 30) next.shift()
          return next
        }
        return prev
      })
      force((n) => n + 1)
    }, 250)
    return () => {
      clearInterval(id)
      // Clear samples on cleanup (when active goes false)
      setSamples([])
    }
  }, [active])

  if (samples.length < 2) {
    return (
      <div className="grid h-11 w-20 place-items-center rounded-lg bg-muted/30 text-[9px] text-muted-foreground">
        <Gauge className="h-3 w-3 opacity-50" />
      </div>
    )
  }

  // Compute speed (img/s) for each consecutive sample
  const speeds: number[] = []
  for (let i = 1; i < samples.length; i++) {
    const dt = (samples[i].ts - samples[i - 1].ts) / 1000
    const dn = samples[i].total - samples[i - 1].total
    if (dt > 0) speeds.push(dn / dt)
  }
  const maxSpeed = Math.max(...speeds, 1)
  const w = 80
  const h = 44
  const stepX = w / Math.max(speeds.length - 1, 1)
  const points = speeds
    .map((s, i) => `${i * stepX},${h - (s / maxSpeed) * (h - 4) - 2}`)
    .join(' ')

  return (
    <div className="rounded-lg bg-muted/20 p-1.5" title="Recent download speed (img/s)">
      <svg width={w} height={h} className="overflow-visible">
        <defs>
          <linearGradient id="sparkline-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={`0,${h} ${points} ${w},${h}`} fill="url(#sparkline-fill)" />
        <polyline
          points={points}
          fill="none"
          stroke="#f43f5e"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Last point marker */}
        {speeds.length > 0 && (
          <circle
            cx={(speeds.length - 1) * stepX}
            cy={h - (speeds[speeds.length - 1] / maxSpeed) * (h - 4) - 2}
            r="2"
            fill="#ec4899"
          />
        )}
      </svg>
      <div className="mt-0.5 text-center text-[8px] font-mono tabular-nums text-muted-foreground">
        {speeds[speeds.length - 1]?.toFixed(1)} img/s
      </div>
    </div>
  )
}
