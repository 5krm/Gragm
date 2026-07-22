'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  X,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Loader2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download as DownloadIcon,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { formatBytes } from '@/lib/format'
import type { DownloadItem } from '@shared/types'

interface Props {
  item: DownloadItem | null
  open: boolean
  onClose: () => void
}

/**
 * Modal showing thumbnails of all pages in a downloaded chapter.
 *
 * Fetches each page from /api/downloads/[id]/pages?page=N&size=thumb lazily.
 * Clicking a thumbnail opens a full-size lightbox viewer with prev/next nav.
 *
 * Works for PDF (extracts embedded JPEG streams), CBZ and ZIP files.
 */
export function PagePreviewDialog({ item, open, onClose }: Props) {
  const [pageCount, setPageCount] = useState(0)
  const [loadedThumbs, setLoadedThumbs] = useState<Set<number>>(new Set())
  const [failedThumbs, setFailedThumbs] = useState<Set<number>>(new Set())
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [zoom, setZoom] = useState(1)
  // Track which item id these states belong to so we can reset on item change
  // (the "adjusting state during render" pattern — avoids useEffect).
  const [trackedItemId, setTrackedItemId] = useState<string | null>(null)
  const [trackedOpen, setTrackedOpen] = useState(false)

  if (open && item && (item.id !== trackedItemId || open !== trackedOpen)) {
    setTrackedItemId(item.id)
    setTrackedOpen(open)
    setPageCount(item.imageCount || 0)
    setLoadedThumbs(new Set())
    setFailedThumbs(new Set())
    setLightboxIndex(null)
    setZoom(1)
  }
  if (!open && trackedOpen) {
    setTrackedOpen(false)
    setLightboxIndex(null)
  }

  // Lightbox keyboard nav
  useEffect(() => {
    if (lightboxIndex === null) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((i) => (i !== null && i > 0 ? i - 1 : i))
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((i) => (i !== null && i < pageCount - 1 ? i + 1 : i))
      } else if (e.key === 'Escape') {
        if (zoom !== 1) setZoom(1)
        else setLightboxIndex(null)
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(3, z + 0.25))
      } else if (e.key === '-') {
        setZoom((z) => Math.max(0.5, z - 0.25))
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [lightboxIndex, pageCount, zoom])

  const onThumbLoaded = useCallback((idx: number) => {
    setLoadedThumbs((prev) => new Set(prev).add(idx))
  }, [])
  const onThumbError = useCallback((idx: number) => {
    setFailedThumbs((prev) => new Set(prev).add(idx))
  }, [])

  return (
    <AnimatePresence>
      {open && item && (
        <motion.div
          key="preview-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[60] grid place-items-center bg-black/70 backdrop-blur-md p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.96, y: 10, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 6, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-2xl"
          >
            {/* Header */}
            <div className="relative shrink-0 overflow-hidden border-b border-border/40 bg-gradient-to-br from-rose-50/60 via-pink-50/40 to-violet-50/30 p-4 dark:from-rose-950/30 dark:via-pink-950/20 dark:to-violet-950/10">
              <div className="absolute right-0 top-0 h-24 w-24 -translate-y-8 translate-x-8 rounded-full bg-rose-500/10 blur-2xl" />
              <div className="relative flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-400">
                    <ImageIcon className="h-3 w-3" />
                    Page Preview
                  </div>
                  <h3 className="mt-0.5 truncate text-sm font-bold text-foreground" title={item.mangaTitle}>
                    {item.mangaTitle} <span className="text-muted-foreground">· Ch {item.chapterNumber}</span>
                  </h3>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
                    {pageCount > 0 ? (
                      <>
                        <span className="font-semibold text-foreground">{pageCount}</span>
                        <span>pages</span>
                        <span className="text-muted-foreground/40">·</span>
                        <span className="font-semibold text-foreground">{formatBytes(Number(item.fileSizeBytes))}</span>
                        <span className="text-muted-foreground/40">·</span>
                        <span>~{formatBytes(Number(item.fileSizeBytes) / Math.max(1, pageCount))}/page</span>
                        <span className="text-muted-foreground/40">·</span>
                        <span className="uppercase">{item.format || 'PDF'}</span>
                        <span className="text-muted-foreground/40">·</span>
                        <span>q{item.quality}</span>
                      </>
                    ) : (
                      <span>Loading…</span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {/* Jump to page input */}
                  {pageCount > 0 && (
                    <label className="hidden items-center gap-1 text-[10px] text-muted-foreground sm:flex">
                      <span>Go</span>
                      <input
                        type="number"
                        min={1}
                        max={pageCount}
                        placeholder="1"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const v = parseInt((e.target as HTMLInputElement).value, 10)
                            if (!isNaN(v) && v >= 1 && v <= pageCount) {
                              setLightboxIndex(v - 1)
                              ;(e.target as HTMLInputElement).value = ''
                            }
                          }
                        }}
                        className="h-7 w-12 rounded-md border border-border/60 bg-background px-1.5 text-center text-xs focus:outline-none focus:ring-1 focus:ring-rose-400"
                        aria-label="Jump to page"
                      />
                    </label>
                  )}
                  {/* Download file button */}
                  <a
                    href={`/api/downloads/${item.id}/file`}
                    download
                    className="hidden h-8 items-center gap-1 rounded-md bg-rose-600 px-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600 sm:inline-flex"
                    title="Download file"
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    File
                  </a>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={onClose}
                    aria-label="Close preview"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Thumbnail grid */}
            <div className="scroll-shadow-vertical flex-1 overflow-y-auto custom-scrollbar p-4">
              {pageCount === 0 ? (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                  {Array.from({ length: Math.max(6, Math.min(12, pageCount || 6)) }, (_, i) => i).map((idx) => (
                    <div
                      key={idx}
                      className="thumb-skeleton aspect-[2/3] rounded-lg border border-border/40 bg-muted/60"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                  {Array.from({ length: pageCount }, (_, i) => i).map((idx) => (
                    <ThumbCard
                      key={idx}
                      itemId={item.id}
                      pageIndex={idx}
                      isActive={lightboxIndex === idx}
                      onLoaded={() => onThumbLoaded(idx)}
                      onError={() => onThumbError(idx)}
                      onClick={() => setLightboxIndex(idx)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="shrink-0 border-t border-border/40 bg-muted/30 px-4 py-2.5">
              <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <ImageIcon className="h-3 w-3" />
                  Click any page to open the lightbox
                </span>
                <span className="font-mono">
                  {loadedThumbs.size}/{pageCount} loaded
                  {failedThumbs.size > 0 && (
                    <span className="ml-2 text-rose-500">{failedThumbs.size} failed</span>
                  )}
                </span>
              </div>
            </div>

            {/* Lightbox overlay (zoomed-in single page) */}
            <Lightbox
              item={item}
              index={lightboxIndex}
              pageCount={pageCount}
              zoom={zoom}
              onZoomIn={() => setZoom((z) => Math.min(3, z + 0.25))}
              onZoomOut={() => setZoom((z) => Math.max(0.5, z - 0.25))}
              onResetZoom={() => setZoom(1)}
              onPrev={() => setLightboxIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
              onNext={() => setLightboxIndex((i) => (i !== null && i < pageCount - 1 ? i + 1 : i))}
              onClose={() => setLightboxIndex(null)}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** A single thumbnail card. Loads lazily and shows a skeleton until loaded. */
function ThumbCard({
  itemId,
  pageIndex,
  isActive,
  onLoaded,
  onError,
  onClick,
}: {
  itemId: string
  pageIndex: number
  isActive: boolean
  onLoaded: () => void
  onError: () => void
  onClick: () => void
}) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const url = `/api/downloads/${itemId}/pages?page=${pageIndex + 1}&size=thumb`

  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2, delay: Math.min(0.3, pageIndex * 0.01) }}
      whileHover={{ y: -2, scale: 1.03 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={`group relative aspect-[2/3] overflow-hidden rounded-lg border bg-muted/40 shadow-sm transition-shadow hover:shadow-md hover:ring-2 hover:ring-rose-400/40 ${
        isActive
          ? 'border-rose-400/60 thumb-active-ring'
          : 'border-border/50'
      }`}
      title={`Page ${pageIndex + 1}`}
    >
      {!loaded && !failed && (
        <div className="thumb-skeleton absolute inset-0 bg-muted/60" />
      )}
      {failed ? (
        <div className="absolute inset-0 grid place-items-center text-[10px] text-rose-500">
          <span className="flex flex-col items-center gap-1">
            <ImageIcon className="h-4 w-4 opacity-50" />
            Failed
          </span>
        </div>
      ) : (
        <img
          src={url}
          alt={`Page ${pageIndex + 1}`}
          loading="lazy"
          className={`h-full w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => {
            setLoaded(true)
            onLoaded()
          }}
          onError={() => {
            setFailed(true)
            setLoaded(true)
            onError()
          }}
        />
      )}
      {/* Always-visible page number badge (bottom-left) */}
      <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white backdrop-blur-sm transition-opacity group-hover:opacity-100">
        {pageIndex + 1}
      </span>
      {/* Hover/maximize indicator (bottom-right) */}
      <div className="absolute bottom-0 right-0 left-0 flex items-center justify-end bg-gradient-to-t from-black/70 to-transparent px-1.5 py-1 opacity-0 transition-opacity group-hover:opacity-100">
        <Maximize2 className="h-3 w-3 text-white" />
      </div>
    </motion.button>
  )
}

/** Full-size single-page viewer with prev/next navigation and zoom. */
function Lightbox({
  item,
  index,
  pageCount,
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onPrev,
  onNext,
  onClose,
}: {
  item: DownloadItem
  index: number | null
  pageCount: number
  zoom: number
  onZoomIn: () => void
  onZoomOut: () => void
  onResetZoom: () => void
  onPrev: () => void
  onNext: () => void
  onClose: () => void
}) {
  const [loaded, setLoaded] = useState(false)
  const [trackedIndex, setTrackedIndex] = useState<number | null>(null)
  const url = index !== null ? `/api/downloads/${item.id}/pages?page=${index + 1}&size=full` : ''

  // "Adjusting state during render" pattern: reset `loaded` whenever `index`
  // changes (avoids the disallowed setState-in-useEffect pattern).
  if (index !== trackedIndex) {
    setTrackedIndex(index)
    setLoaded(false)
  }

  return (
    <AnimatePresence>
      {index !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="absolute inset-0 z-10 flex flex-col bg-black/95"
          onClick={onClose}
        >
          {/* Top bar */}
          <div
            className="flex items-center justify-between gap-2 border-b border-white/10 p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-xs text-white/80">
              <span className="font-mono">
                Page {index + 1} / {pageCount}
              </span>
              <span className="text-white/40">·</span>
              <span className="text-white/60">{Math.round(zoom * 100)}%</span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-white/80 hover:bg-white/10 hover:text-white"
                onClick={onZoomOut}
                disabled={zoom <= 0.5}
                title="Zoom out (-)"
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-white/80 hover:bg-white/10 hover:text-white"
                onClick={onResetZoom}
                title="Reset zoom (1)"
              >
                <span className="text-xs font-mono">{Math.round(zoom * 100)}%</span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-white/80 hover:bg-white/10 hover:text-white"
                onClick={onZoomIn}
                disabled={zoom >= 3}
                title="Zoom in (+)"
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
              <a
                href={url}
                download={`page-${index + 1}.jpg`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                title="Download page"
              >
                <DownloadIcon className="h-4 w-4" />
              </a>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-white/80 hover:bg-white/10 hover:text-white"
                onClick={onClose}
                title="Close lightbox (Esc)"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Image area */}
          <div
            className="relative flex flex-1 items-center justify-center overflow-hidden"
            onClick={onClose}
          >
            {!loaded && (
              <div className="absolute inset-0 grid place-items-center">
                <Loader2 className="h-6 w-6 animate-spin text-white/60" />
              </div>
            )}
            <motion.img
              key={index}
              src={url}
              alt={`Page ${index + 1}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: loaded ? 1 : 0, scale: zoom }}
              transition={{ duration: 0.2 }}
              onLoad={() => setLoaded(true)}
              onClick={(e) => e.stopPropagation()}
              className="lightbox-image max-h-full max-w-full select-none object-contain"
              style={{ cursor: zoom > 1 ? 'grab' : 'default' }}
              draggable={false}
            />

            {/* Prev / Next buttons */}
            {index > 0 && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onPrev()
                }}
                className="group absolute left-4 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-all hover:bg-white/20 hover:scale-105"
                title="Previous page (←)"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
            )}
            {index < pageCount - 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onNext()
                }}
                className="group absolute right-4 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-all hover:bg-white/20 hover:scale-105"
                title="Next page (→)"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            )}
          </div>

          {/* Bottom hint with styled kbd elements */}
          <div className="flex items-center justify-center gap-3 border-t border-white/10 px-3 py-2 text-[10px] text-white/60">
            <span className="flex items-center gap-1">
              <kbd className="kbd-hint">←</kbd>
              <kbd className="kbd-hint">→</kbd>
              <span className="ml-1">navigate</span>
            </span>
            <span className="text-white/20">·</span>
            <span className="flex items-center gap-1">
              <kbd className="kbd-hint">+</kbd>
              <kbd className="kbd-hint">−</kbd>
              <span className="ml-1">zoom</span>
            </span>
            <span className="text-white/20">·</span>
            <span className="flex items-center gap-1">
              <kbd className="kbd-hint">Esc</kbd>
              <span className="ml-1">close</span>
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
