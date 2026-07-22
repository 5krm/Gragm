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
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useDownloadStore } from '@/lib/store'
import { useSession } from '@/lib/session'
import { formatBytes, formatDuration } from '@/lib/format'
import {
  staggerContainer,
  fadeUp,
  slideInTop,
  fadeIn,
} from '@/lib/motion'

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

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/50 bg-card shadow-sm">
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

      {/* Stat strip */}
      <motion.div
        variants={staggerContainer(0.04, 0.02)}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-2 gap-px border-b border-border/50 bg-border/50 sm:grid-cols-4"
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
        <AnimatePresence>
          {active && (
            <motion.div
              key="active-chapter"
              initial="hidden"
              animate="visible"
              exit="hidden"
              variants={fadeIn}
              className="mt-3 rounded-lg bg-gradient-to-r from-rose-50/70 to-pink-50/50 dark:from-rose-950/30 dark:to-pink-950/20 p-3 text-[11px] ring-1 ring-rose-200/50 dark:ring-rose-800/50"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {active.chapterTitle}
                </span>
                <span className="font-mono text-rose-600 dark:text-rose-400 tabular-nums">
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Chapter list + log */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2">
        <div className="border-b border-border/50 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between px-4 py-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Chapters
            </span>
            <Badge variant="outline" className="border-rose-200 dark:border-rose-800 text-[10px] text-rose-700 dark:text-rose-400">
              {chapters.length}
            </Badge>
          </div>
          <ScrollArea className="h-72 lg:h-[calc(100%-2rem)]">
            <ul className="divide-y divide-border/50">
              {chapters.length === 0 && (
                <li className="px-4 py-8 text-center text-xs text-muted-foreground">
                  <Activity className="mx-auto mb-2 h-5 w-5 text-muted-foreground/30" />
                  No download activity yet.
                </li>
              )}
              {chapters.map((c) => (
                <motion.li
                  key={c.index}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className="group flex items-center gap-3 px-4 py-2.5"
                >
                  <StatusIcon status={c.status} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-foreground">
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
                          <span>{formatBytes(c.fileSizeBytes)}</span>
                          <span>· {c.imageCount} pages</span>
                          {c.durationMs && <span>· {formatDuration(c.durationMs)}</span>}
                        </>
                      )}
                      {c.status === 'failed' && <span className="text-rose-500 dark:text-rose-400">failed</span>}
                      {c.status === 'pending' && <span>queued</span>}
                    </div>
                  </div>
                  {c.status === 'failed' && !isDownloading && (
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => retryChapter(c.index)}
                      disabled={!connected}
                      title={`Retry "${c.chapterTitle}"`}
                      className="grid h-7 w-7 place-items-center rounded-md bg-amber-100 text-amber-700 opacity-0 transition-opacity hover:bg-amber-200 group-hover:opacity-100 dark:bg-amber-950/50 dark:text-amber-400 dark:hover:bg-amber-900/50 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <RotateCw className="h-3 w-3" />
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
              ))}
            </ul>
          </ScrollArea>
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

function Stat({
  label,
  value,
  icon,
  accent,
}: {
  label: string
  value: string
  icon: React.ReactNode
  accent: 'rose' | 'amber' | 'emerald' | 'slate'
}) {
  const palette = {
    rose: 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/50',
    amber: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/50',
    emerald: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/50',
    slate: 'text-muted-foreground bg-muted',
  }[accent]
  return (
    <motion.div variants={fadeUp} className="flex items-center gap-2 bg-card p-3">
      <span className={`grid h-7 w-7 place-items-center rounded-md ${palette}`}>{icon}</span>
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
        <div className="truncate text-sm font-bold tabular-nums text-foreground">{value}</div>
      </div>
    </motion.div>
  )
}

function StatusIcon({ status }: { status: string }) {
  if (status === 'done')
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
  if (status === 'failed') return <XCircle className="h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
  if (status === 'active')
    return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-rose-500 dark:text-rose-400" />
  return <div className="h-4 w-4 shrink-0 rounded-full border-2 border-border" />
}

function LogFeed() {
  const log = useDownloadStore((s) => s.log)
  const ref = useRef<HTMLDivElement>(null)
  const palette: Record<string, string> = {
    info: 'text-muted-foreground',
    warn: 'text-amber-600 dark:text-amber-400',
    error: 'text-rose-600 dark:text-rose-400',
    success: 'text-emerald-600 dark:text-emerald-400',
  }
  const levelIcons: Record<string, React.ReactNode> = {
    info: <CircleDot className="h-2.5 w-2.5 text-muted-foreground/50" />,
    warn: <span className="h-2.5 w-2.5 rounded-full bg-amber-400 dark:bg-amber-500" />,
    error: <XCircle className="h-2.5 w-2.5 text-rose-400" />,
    success: <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" />,
  }
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div ref={ref} className="max-h-72 px-4 pb-4 font-mono text-[11px] leading-relaxed">
        {log.length === 0 ? (
          <div className="py-8 text-center">
            <Terminal className="mx-auto mb-2 h-5 w-5 text-muted-foreground/30" />
            <p className="text-xs text-muted-foreground">Logs will stream here during download.</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {log.map((e) => (
              <motion.div
                key={e.id}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="flex gap-2 border-b border-border/50 py-1.5"
              >
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {new Date(e.ts).toLocaleTimeString([], { hour12: false })}
                </span>
                <span className="shrink-0">{levelIcons[e.level] || levelIcons.info}</span>
                <span className={`flex-1 ${palette[e.level] || 'text-muted-foreground'}`}>{e.message}</span>
              </motion.div>
            ))}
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
