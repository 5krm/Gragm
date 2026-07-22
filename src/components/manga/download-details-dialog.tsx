'use client'

import {
  FileText,
  FileArchive,
  Package,
  Download as DownloadIcon,
  Trash2,
  ExternalLink,
  Calendar,
  HardDrive,
  Image as ImageIcon,
  Gauge,
  Clock,
  Hash,
  BookOpen,
  Tag,
  Link2,
  Settings2,
  Images,
  RefreshCw,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { useToast } from '@/hooks/use-toast'
import { useSession } from '@/lib/session'
import { formatBytes, formatDuration, timeAgo } from '@/lib/format'
import type { DownloadItem } from '@shared/types'

interface Props {
  item: DownloadItem | null
  open: boolean
  onClose: () => void
  onDelete?: (id: string) => void
  onOpenPreview?: (item: DownloadItem) => void
}

/** A modal showing the full metadata of a download: cover, file info,
 *  chapter info, source URL, and quick actions (download / delete / open source). */
export function DownloadDetailsDialog({ item, open, onClose, onDelete, onOpenPreview }: Props) {
  const { setUrl } = useSession()
  const { toast } = useToast()

  const handleLoadInParser = () => {
    if (!item) return
    setUrl(item.mangaUrl)
    toast({
      title: 'Loaded into parser',
      description: `URL set — click Parse to re-fetch chapters from "${item.mangaTitle}".`,
    })
    onClose()
    // Scroll to the URL input on mobile (parse column)
    setTimeout(() => {
      const input = document.querySelector('[data-action="url-input"]') as HTMLInputElement | null
      if (input) {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' })
        input.focus({ preventScroll: true })
      }
    }, 100)
  }
  return (
    <AnimatePresence>
      {open && item && (
        <motion.div
          key="details-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 backdrop-blur-sm p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, y: 10, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 6, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl"
          >
            {/* Header with gradient accent */}
            <div className="relative overflow-hidden border-b border-border/40 bg-gradient-to-br from-rose-50/60 via-pink-50/40 to-violet-50/30 p-5 dark:from-rose-950/30 dark:via-pink-950/20 dark:to-violet-950/10">
              <div className="absolute right-0 top-0 h-32 w-32 -translate-y-12 translate-x-12 rounded-full bg-rose-500/10 blur-2xl" />
              <div className="relative flex items-start gap-4">
                {/* Cover / format icon */}
                <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-muted to-muted/60 shadow-md ring-1 ring-border/50">
                  {item.coverUrl ? (
                    <img
                      src={item.coverUrl}
                      alt={item.mangaTitle}
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none'
                        const sib = (e.target as HTMLImageElement).nextElementSibling as HTMLElement | null
                        if (sib) sib.style.display = 'grid'
                      }}
                    />
                  ) : null}
                  <div
                    className={`absolute inset-0 grid place-items-center ${formatColorClass(item.format).bg} ${item.coverUrl ? 'hidden' : ''}`}
                  >
                    {formatIcon(item.format)}
                  </div>
                  <span className={`absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full text-[9px] font-black uppercase ring-2 ring-background shadow-md ${formatColorClass(item.format).solid}`}>
                    {formatLetter(item.format)}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-400">
                    <BookOpen className="h-3 w-3" />
                    Manga Chapter
                  </div>
                  <h3 className="mt-0.5 truncate text-base font-bold text-foreground" title={item.mangaTitle}>
                    {item.mangaTitle}
                  </h3>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Hash className="h-3 w-3" />
                      Ch {item.chapterNumber}
                    </span>
                    {item.chapterTitle && item.chapterTitle !== `Chapter ${item.chapterNumber}` && (
                      <>
                        <span>·</span>
                        <span className="truncate" title={item.chapterTitle}>{item.chapterTitle}</span>
                      </>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge variant="outline" className={`text-[10px] uppercase ${formatColorClass(item.format).badge}`}>
                      {item.format || 'pdf'}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">
                      q{item.quality}
                    </Badge>
                    {item.status !== 'completed' && (
                      <Badge variant="outline" className="border-rose-200 text-[10px] text-rose-600 dark:border-rose-800 dark:text-rose-400">
                        {item.status}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Body: file metadata grid */}
            <div className="grid grid-cols-2 gap-px bg-border/30">
              <MetaCell
                icon={<HardDrive className="h-3.5 w-3.5" />}
                label="File size"
                value={formatBytes(item.fileSizeBytes)}
                accent="rose"
              />
              <MetaCell
                icon={<ImageIcon className="h-3.5 w-3.5" />}
                label="Pages"
                value={item.imageCount.toLocaleString()}
                accent="emerald"
              />
              <MetaCell
                icon={<Clock className="h-3.5 w-3.5" />}
                label="Duration"
                value={formatDuration(item.durationMs)}
                accent="amber"
              />
              <MetaCell
                icon={<Gauge className="h-3.5 w-3.5" />}
                label="Speed"
                value={
                  item.durationMs > 0
                    ? `${(item.imageCount / (item.durationMs / 1000)).toFixed(1)} img/s`
                    : '—'
                }
                accent="violet"
              />
              <MetaCell
                icon={<Calendar className="h-3.5 w-3.5" />}
                label="Created"
                value={timeAgo(item.createdAt)}
                sub={new Date(item.createdAt).toLocaleString()}
                accent="slate"
              />
              <MetaCell
                icon={<Settings2 className="h-3.5 w-3.5" />}
                label="Status"
                value={item.status}
                accent="slate"
              />
            </div>

            {/* Source URL */}
            <div className="border-t border-border/40 bg-muted/20 p-4">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                <Link2 className="h-3 w-3" />
                Source URL
              </div>
              <a
                href={item.mangaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-2 text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 transition-colors"
                title={item.mangaUrl}
              >
                <span className="truncate font-mono underline-offset-2 group-hover:underline">{item.mangaUrl}</span>
                <ExternalLink className="h-3 w-3 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </div>

            <Separator />

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <Tag className="h-3 w-3" />
                <span>ID: <span className="font-mono">{item.id.slice(0, 12)}</span></span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onDelete && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
                    onClick={() => {
                      onDelete(item.id)
                      onClose()
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                )}
                {item.mangaUrl && !item.mangaUrl.startsWith('demo://') && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1 text-xs text-violet-700 hover:bg-violet-50 hover:text-violet-800 dark:text-violet-400 dark:hover:bg-violet-950/50"
                    onClick={handleLoadInParser}
                    title="Load this manga's URL into the parser to re-fetch chapters"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Re-parse
                  </Button>
                )}
                {onOpenPreview && item.format !== 'batch_zip' && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1 text-xs text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
                    onClick={() => {
                      onOpenPreview(item)
                      onClose()
                    }}
                  >
                    <Images className="h-3.5 w-3.5" />
                    Preview pages
                  </Button>
                )}
                <Button
                  size="sm"
                  className="h-8 gap-1 bg-rose-600 text-xs hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600"
                  asChild
                >
                  <a href={`/api/downloads/${item.id}/file`} download>
                    <DownloadIcon className="h-3.5 w-3.5" />
                    Download {item.format?.toUpperCase() || 'PDF'}
                  </a>
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function MetaCell({
  icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: React.ReactNode
  label: string
  value: string
  sub?: string
  accent: 'rose' | 'amber' | 'emerald' | 'violet' | 'slate'
}) {
  const palette = {
    rose: 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/50',
    amber: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/50',
    emerald: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/50',
    violet: 'text-violet-600 bg-violet-50 dark:text-violet-400 dark:bg-violet-950/50',
    slate: 'text-muted-foreground bg-muted',
  }[accent]
  return (
    <div className="flex items-center gap-2 bg-card p-3">
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-md ${palette}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
        <div className="truncate text-xs font-bold text-foreground" title={sub || value}>
          {value}
        </div>
      </div>
    </div>
  )
}

function formatIcon(format?: string) {
  if (format === 'cbz') return <FileArchive className="h-7 w-7" />
  if (format === 'zip') return <Package className="h-7 w-7" />
  return <FileText className="h-7 w-7" />
}

function formatLetter(format?: string) {
  if (format === 'cbz') return 'C'
  if (format === 'zip') return 'Z'
  return 'P'
}

function formatColorClass(format?: string) {
  if (format === 'cbz') {
    return {
      bg: 'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400',
      solid: 'bg-violet-500 text-white',
      badge: 'border-violet-200 text-violet-600 dark:border-violet-800 dark:text-violet-400',
    }
  }
  if (format === 'zip') {
    return {
      bg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
      solid: 'bg-amber-500 text-white',
      badge: 'border-amber-200 text-amber-600 dark:border-amber-800 dark:text-amber-400',
    }
  }
  return {
    bg: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
    solid: 'bg-rose-500 text-white',
    badge: 'border-rose-200 text-rose-600 dark:border-rose-800 dark:text-rose-400',
  }
}
