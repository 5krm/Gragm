'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Loader2, Trash2, Download, Search, FileDown, ExternalLink } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { adminFetch } from '@/lib/admin/client'
import { formatBytes } from '@/lib/format'

interface AdminDownload {
  id: string
  mangaTitle: string
  mangaUrl: string
  coverUrl: string | null
  chapterTitle: string
  chapterNumber: number
  fileSizeBytes: string
  imageCount: number
  quality: number
  durationMs: number
  status: string
  format: string
  pdfPath: string
  createdAt: string
}

export default function AdminDownloadsPage() {
  const [items, setItems] = useState<AdminDownload[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'failed'>('all')
  const { toast } = useToast()

  const load = useCallback(async () => {
    const res = await adminFetch<{ items: AdminDownload[] }>('/api/admin/downloads')
    if (res.ok) setItems(res.data.items)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await adminFetch<{ items: AdminDownload[] }>('/api/admin/downloads')
      if (cancelled) return
      if (res.ok) setItems(res.data.items)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false
      if (!q) return true
      return (
        d.mangaTitle.toLowerCase().includes(q) ||
        d.chapterTitle.toLowerCase().includes(q)
      )
    })
  }, [items, query, statusFilter])

  const removeOne = async (d: AdminDownload) => {
    if (!confirm(`Delete "${d.mangaTitle} — ${d.chapterTitle}"? The file will be removed too.`)) return
    const res = await adminFetch(`/api/admin/downloads?id=${d.id}`, { method: 'DELETE' })
    if (!res.ok) {
      toast({ title: 'Failed to delete', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: 'Download deleted' })
    load()
  }

  const removeAll = async () => {
    if (!confirm(`Delete ALL ${items.length} downloads? This cannot be undone.`)) return
    const res = await adminFetch('/api/admin/downloads', { method: 'DELETE' })
    if (!res.ok) {
      toast({ title: 'Failed', description: res.error, variant: 'destructive' })
      return
    }
    toast({ title: 'All downloads deleted' })
    load()
  }

  if (loading) {
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const totalSize = items.reduce((s, d) => s + Number(d.fileSizeBytes), 0)
  const totalPages = items.reduce((s, d) => s + d.imageCount, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Downloads</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {items.length} downloads · {totalPages.toLocaleString()} pages · {formatBytes(totalSize)}
          </p>
        </div>
        {items.length > 0 && (
          <Button variant="outline" size="sm" onClick={removeAll} className="gap-1.5 text-rose-600">
            <Trash2 className="h-3.5 w-3.5" /> Delete all
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by manga or chapter title…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
        <div className="flex items-center gap-1 rounded-md border border-border bg-card p-0.5">
          {(['all', 'completed', 'failed'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                statusFilter === s
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="grid place-items-center py-12 text-center">
            <Download className="h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 text-sm font-medium">No downloads found</p>
            <p className="text-xs text-muted-foreground">
              {items.length === 0
                ? 'Downloads will appear here as users generate them.'
                : 'No downloads match your filters.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Manga</th>
                    <th className="px-3 py-2.5 font-medium">Chapter</th>
                    <th className="px-3 py-2.5 font-medium">Format</th>
                    <th className="px-3 py-2.5 font-medium">Size</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((d) => (
                    <tr key={d.id} className="hover:bg-muted/30">
                      <td className="max-w-[220px] px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          {d.coverUrl && (
                            <img
                              src={d.coverUrl}
                              alt=""
                              className="h-9 w-7 shrink-0 rounded object-cover"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-medium">{d.mangaTitle}</p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              Ch {d.chapterNumber}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-2.5 text-xs text-muted-foreground">
                        {d.chapterTitle}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant="outline" className="text-[10px] uppercase">
                          {d.format}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-xs tabular-nums">
                        {formatBytes(Number(d.fileSizeBytes))}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge
                          variant={d.status === 'completed' ? 'default' : 'destructive'}
                          className="text-[10px]"
                        >
                          {d.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-muted-foreground">
                        {new Date(d.createdAt).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <a
                            href={`/api/downloads/${d.id}/file`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                            title="Download file"
                          >
                            <FileDown className="h-3.5 w-3.5" />
                          </a>
                          {d.mangaUrl && (
                            <a
                              href={d.mangaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                              title="Open source"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            onClick={() => removeOne(d)}
                            className="grid h-7 w-7 place-items-center rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
