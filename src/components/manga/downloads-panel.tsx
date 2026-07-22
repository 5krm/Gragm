'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  FileText,
  Trash2,
  Download as DownloadIcon,
  HardDriveDownload,
  RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { formatBytes, formatDuration, timeAgo } from '@/lib/format'
import type { DownloadItem } from '@shared/types'

export function DownloadsPanel() {
  const qc = useQueryClient()
  const { toast } = useToast()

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

  return (
    <div className="flex h-full flex-col rounded-2xl border border-rose-100 bg-white shadow-sm shadow-rose-100/40">
      <div className="flex items-center justify-between border-b border-slate-100 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600">
            <HardDriveDownload className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Library</h3>
            <p className="text-[11px] text-slate-500">
              {items.length} file(s) · {formatBytes(totalSize)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            className="h-8 w-8 p-0 text-slate-500"
            onClick={() => refetch()}
            title="Refresh"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
          {items.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              className="h-8 gap-1 text-xs text-slate-500 hover:text-rose-600"
              onClick={() => clearAll.mutate()}
              disabled={clearAll.isPending}
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </Button>
          )}
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="max-h-[26rem]">
          {isLoading ? (
            <div className="space-y-2 p-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              <FileText className="mx-auto mb-2 h-6 w-6 text-slate-300" />
              No downloads yet. Completed chapters will land here.
            </div>
          ) : (
            <ul className="divide-y divide-slate-50">
              {items.map((d) => (
                <li key={d.id} className="group flex items-center gap-3 p-3 hover:bg-slate-50">
                  <div className="grid h-10 w-9 shrink-0 place-items-center rounded-md bg-rose-50 text-rose-600">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-slate-800">
                      {d.mangaTitle}{' '}
                      <span className="text-slate-400">· Ch {d.chapterNumber}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-400">
                      <span className="font-medium text-slate-500">
                        {formatBytes(d.fileSizeBytes)}
                      </span>
                      <span>· {d.imageCount} pages</span>
                      <span>· q{d.quality}</span>
                      <span>· {formatDuration(d.durationMs)}</span>
                      <span>· {timeAgo(d.createdAt)}</span>
                      {d.status !== 'completed' && (
                        <Badge variant="outline" className="border-rose-200 text-[9px] text-rose-600">
                          {d.status}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <a
                      href={`/api/downloads/${d.id}/file`}
                      className="grid h-8 w-8 place-items-center rounded-md bg-rose-100 text-rose-700 hover:bg-rose-200"
                      title="Download PDF"
                    >
                      <DownloadIcon className="h-3.5 w-3.5" />
                    </a>
                    <button
                      onClick={() => removeOne.mutate(d.id)}
                      className="grid h-8 w-8 place-items-center rounded-md text-slate-400 opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
