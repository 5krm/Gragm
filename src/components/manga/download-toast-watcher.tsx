'use client'

import { useEffect, useRef } from 'react'
import { useDownloadStore } from '@/lib/store'
import { useToast } from '@/hooks/use-toast'
import { Rocket, CheckCircle2, AlertCircle, XCircle } from 'lucide-react'

/** Watches the download store and fires toast notifications on key lifecycle
 *  events: download started, completed, failed, or cancelled.
 *
 *  Rendered once at the page root (no UI output). */
export function DownloadToastWatcher() {
  const { toast } = useToast()
  const isDownloading = useDownloadStore((s) => s.isDownloading)
  const summary = useDownloadStore((s) => s.summary)
  const finishedAt = useDownloadStore((s) => s.finishedAt)
  const startedAt = useDownloadStore((s) => s.startedAt)

  const lastStartedRef = useRef<number | null>(null)
  const lastFinishedRef = useRef<number | null>(null)

  // Notify on download start
  useEffect(() => {
    if (isDownloading && startedAt && startedAt !== lastStartedRef.current) {
      lastStartedRef.current = startedAt
      toast({
        title: 'Download started',
        description: 'Fetching chapters in parallel — watch live progress below.',
        duration: 3000,
      })
    }
  }, [isDownloading, startedAt, toast])

  // Notify on download complete
  useEffect(() => {
    if (!isDownloading && summary && finishedAt && finishedAt !== lastFinishedRef.current) {
      lastFinishedRef.current = finishedAt
      const isFailure = summary.failed > 0
      const isPartial = summary.failed > 0 && summary.success > 0
      toast({
        title: isPartial
          ? `Completed with ${summary.failed} failure(s)`
          : isFailure
            ? 'Download failed'
            : 'Download complete!',
        description: `${summary.success} ok · ${summary.totalImages} images · ${(summary.durationMs / 1000).toFixed(1)}s${summary.avgSpeed > 0 ? ` · ${summary.avgSpeed.toFixed(1)} img/s` : ''}`,
        duration: isFailure ? 8000 : 5000,
        variant: isFailure ? 'destructive' : 'default',
      })
    }
  }, [isDownloading, summary, finishedAt, toast])

  return null
}
