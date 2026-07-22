'use client'

import { useMemo, useState, useRef } from 'react'
import { CheckCheck, Square, SquareDashed, ListChecks, ArrowRightLeft, BookOpen, Search, X, Zap, SkipForward, Rewind, ArrowDownAZ, ArrowUpZA, FileText, HardDrive, Hash, Sparkles } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useSession, selectedChapters } from '@/lib/session'
import { staggerContainer, slideInLeft, scaleIn, EASE_OUT } from '@/lib/motion'

export function ChapterSelector() {
  const { manga, selected, toggle, selectAll, selectNone, selectRange, invert, settings } =
    useSession()
  const [rangeStart, setRangeStart] = useState('')
  const [rangeEnd, setRangeEnd] = useState('')
  const [filter, setFilter] = useState('')
  const [sortAsc, setSortAsc] = useState(true)
  const [lastClicked, setLastClicked] = useState<number | null>(null)
  const [hoverUrl, setHoverUrl] = useState<string | null>(null)

  const sorted = useMemo(
    () => manga ? [...manga.chapters].sort((a, b) => sortAsc ? a.number - b.number : b.number - a.number) : [],
    [manga, sortAsc],
  )

  // Apply text filter on top of sorted chapter list
  const visible = useMemo(() => {
    if (!filter.trim()) return sorted
    const q = filter.toLowerCase()
    return sorted.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.url.toLowerCase().includes(q) ||
        String(c.number).includes(q),
    )
  }, [sorted, filter])

  if (!manga) return null

  const chosen = selectedChapters(manga, selected)
  const applyRange = () => {
    const a = parseFloat(rangeStart)
    const b = parseFloat(rangeEnd)
    if (Number.isNaN(a) || Number.isNaN(b)) return
    selectRange(a, b)
  }

  // Quick presets: First 10 / Latest 10
  const selectFirst10 = () => {
    const first10 = [...manga.chapters].sort((a, b) => a.number - b.number).slice(0, 10).map((c) => c.number)
    useSession.setState({ selected: new Set(first10) })
  }
  const selectLatest10 = () => {
    const latest10 = [...manga.chapters].sort((a, b) => a.number - b.number).slice(-10).map((c) => c.number)
    useSession.setState({ selected: new Set(latest10) })
  }

  // Shift+click range selection handler
  const handleChapterClick = (chapterNum: number, e: React.MouseEvent) => {
    if (e.shiftKey && lastClicked !== null) {
      selectRange(Math.min(lastClicked, chapterNum), Math.max(lastClicked, chapterNum))
    } else {
      toggle(chapterNum)
    }
    setLastClicked(chapterNum)
  }

  // Selection summary calculations
  const selectedCount = selected.size
  const totalChapters = manga.chapters.length
  const estimatedPages = chosen.length * 40 // rough estimate ~40 pages per chapter
  const estimatedSizeMB = estimatedPages * 0.5 // rough estimate ~0.5MB per page

  const formatEstSize = (mb: number) => {
    if (mb < 1) return `${Math.round(mb * 1024)} KB`
    if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`
    return `${Math.round(mb)} MB`
  }

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/50 bg-card shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/50 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
            <ListChecks className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Chapters</h3>
            <p className="text-[11px] text-muted-foreground">
              {selectedCount} of {totalChapters} selected
              {filter.trim() && (
                <Badge variant="outline" className="ml-1.5 text-[9px] h-4 px-1.5 bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400">
                  {visible.length} match
                </Badge>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" className="h-8 gap-1 px-2 text-xs" onClick={selectAll}>
            <CheckCheck className="h-3.5 w-3.5" /> All
          </Button>
          <Button size="sm" variant="ghost" className="h-8 gap-1 px-2 text-xs" onClick={selectNone}>
            <Square className="h-3.5 w-3.5" /> None
          </Button>
          <Button size="sm" variant="ghost" className="h-8 gap-1 px-2 text-xs" onClick={invert}>
            <ArrowRightLeft className="h-3.5 w-3.5" /> Invert
          </Button>
          {/* Sort toggle */}
          <Button
            size="sm"
            variant="ghost"
            className="h-8 gap-1 px-2 text-xs"
            onClick={() => setSortAsc(!sortAsc)}
            title={sortAsc ? 'Sort ascending' : 'Sort descending'}
          >
            {sortAsc ? <ArrowDownAZ className="h-3.5 w-3.5" /> : <ArrowUpZA className="h-3.5 w-3.5" />}
            {sortAsc ? 'Asc' : 'Desc'}
          </Button>
        </div>
      </div>

      {/* Manga title + settings badges + quick presets */}
      <div className="flex flex-wrap items-end gap-2 border-b border-border/50 bg-gradient-to-r from-rose-50/40 to-pink-50/30 dark:from-rose-950/20 dark:to-pink-950/10 p-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground min-w-0 flex-1">
          <BookOpen className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
          <span className="truncate" title={manga.title}>{manga.title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex flex-col gap-1">
            <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">From</Label>
            <Input
              value={rangeStart}
              onChange={(e) => setRangeStart(e.target.value)}
              placeholder="1"
              className="h-8 w-24 text-xs"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">To</Label>
            <Input
              value={rangeEnd}
              onChange={(e) => setRangeEnd(e.target.value)}
              placeholder="50"
              className="h-8 w-24 text-xs"
            />
          </div>
          <Button size="sm" className="h-8 bg-rose-600 dark:bg-rose-500 text-xs hover:bg-rose-700 dark:hover:bg-rose-600" onClick={applyRange}>
            Select range
          </Button>
        </div>
        {/* Quick presets with count badges */}
        <div className="flex items-center gap-1.5 ml-auto">
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1 px-2.5 text-[11px] border-border/60 bg-rose-50/30 dark:bg-rose-950/10 hover:bg-rose-100/50 dark:hover:bg-rose-950/20"
            onClick={selectFirst10}
            title="Select first 10 chapters"
          >
            <Rewind className="h-3 w-3 text-rose-500 dark:text-rose-400" /> First
            <Badge className="text-[9px] h-4 px-1 bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800">
              10
            </Badge>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1 px-2.5 text-[11px] border-border/60 bg-rose-50/30 dark:bg-rose-950/10 hover:bg-rose-100/50 dark:hover:bg-rose-950/20"
            onClick={selectLatest10}
            title="Select latest 10 chapters"
          >
            <SkipForward className="h-3 w-3 text-rose-500 dark:text-rose-400" /> Latest
            <Badge className="text-[9px] h-4 px-1 bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800">
              10
            </Badge>
          </Button>
        </div>
        <div className="ml-auto flex items-center gap-1 text-[11px] text-muted-foreground">
          <Badge variant="outline" className="border-rose-200 dark:border-rose-800 bg-card text-rose-700 dark:text-rose-400">
            q={settings.quality}
          </Badge>
          <Badge variant="outline" className="border-amber-200 dark:border-amber-800 bg-card text-amber-700 dark:text-amber-400">
            workers={settings.workers}
          </Badge>
          <Badge variant="outline" className="border-violet-200 dark:border-violet-800 bg-card text-violet-700 dark:text-violet-400 uppercase">
            {settings.format}
          </Badge>
        </div>
      </div>

      {/* Selection summary bar */}
      <AnimatePresence>
        {selectedCount > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="border-b border-border/50 bg-gradient-to-r from-rose-50/50 via-pink-50/30 to-fuchsia-50/20 dark:from-rose-950/30 dark:via-pink-950/15 dark:to-fuchsia-950/10 overflow-hidden"
          >
            <div className="flex items-center gap-3 p-2 text-[11px]">
              <span className="flex items-center gap-1 rounded-md bg-rose-100 dark:bg-rose-950/40 px-2 py-1 font-bold text-rose-700 dark:text-rose-400 ring-1 ring-rose-200/40 dark:ring-rose-800/20">
                <Hash className="h-3 w-3" />
                {selectedCount} chapters
              </span>
              <span className="flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1 font-semibold text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-200/30 dark:ring-emerald-800/20">
                <FileText className="h-3 w-3" />
                ~{estimatedPages} pages (est.)
              </span>
              <span className="flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/40 px-2 py-1 font-semibold text-amber-600 dark:text-amber-400 ring-1 ring-amber-200/30 dark:ring-amber-800/20">
                <HardDrive className="h-3 w-3" />
                ~{formatEstSize(estimatedSizeMB)} (est.)
              </span>
              <span className="ml-auto text-muted-foreground text-[10px]">
                Shift+Click to select range
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chapter filter */}
      {sorted.length > 8 && (
        <div className="border-b border-border/30 bg-muted/20 p-2.5">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter chapters by title, number, or URL…"
              className="h-8 pl-8 pr-7 text-xs bg-background"
            />
            {filter && (
              <button
                onClick={() => setFilter('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 grid h-4 w-4 place-items-center rounded-full bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            )}
            {/* Results count badge */}
            {filter.trim() && (
              <Badge variant="outline" className="absolute right-8 top-1/2 -translate-y-1/2 text-[9px] h-4 px-1 bg-background border-border/40 text-muted-foreground">
                {visible.length}/{sorted.length}
              </Badge>
            )}
          </div>
        </div>
      )}

      <ScrollArea className="min-h-0 flex-1">
        <div className="max-h-[28rem]">
          <motion.ul
            variants={staggerContainer(0.025, 0.04)}
            initial="hidden"
            animate="visible"
            className="divide-y divide-border/50"
          >
            {visible.map((c) => {
              const isSel = selected.has(c.number)
              return (
                <motion.li key={c.url} variants={slideInLeft} layout>
                  <motion.button
                    type="button"
                    onClick={(e) => handleChapterClick(c.number, e)}
                    whileTap={{ scale: 0.99 }}
                    onMouseEnter={() => setHoverUrl(c.url)}
                    onMouseLeave={() => setHoverUrl(null)}
                    className={`group relative flex w-full items-center gap-3 px-4 py-2.5 text-left transition-all hover-lift ${
                      isSel ? 'bg-gradient-to-r from-rose-50/70 to-pink-50/30 dark:from-rose-950/30 dark:to-pink-950/10 hover:bg-rose-50 dark:hover:bg-rose-950/30' : 'hover:bg-accent/50'
                    }`}
                  >
                    <motion.span
                      animate={{ scale: isSel ? 1 : 0.92 }}
                      transition={{ duration: 0.18, ease: EASE_OUT }}
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-all ${
                        isSel
                          ? 'border-rose-500 bg-rose-500 dark:bg-rose-600 text-white'
                          : 'border-border bg-card text-transparent group-hover:border-rose-300 dark:group-hover:border-rose-700'
                      }`}
                    >
                      <CheckCheck className="h-3 w-3" />
                    </motion.span>
                    {/* Chapter number in gradient pill */}
                    <span className={`grid h-9 w-7 shrink-0 place-items-center rounded-lg text-[11px] font-bold tabular-nums transition-all ${
                      isSel
                        ? 'bg-gradient-to-br from-rose-400 to-pink-500 dark:from-rose-500 dark:to-pink-600 text-white shadow-sm'
                        : 'bg-gradient-to-br from-muted to-muted/80 text-muted-foreground group-hover:from-rose-100 group-hover:to-pink-100 dark:group-hover:from-rose-950/50 dark:group-hover:to-pink-950/30 group-hover:text-rose-600 dark:group-hover:text-rose-400'
                    }`}>
                      {c.number || '?'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-foreground group-hover:text-rose-700 dark:group-hover:text-rose-400 transition-colors">
                        {c.title}
                      </span>
                      {/* URL preview on hover */}
                      <AnimatePresence>
                        {hoverUrl === c.url && (
                          <motion.span
                            initial={{ opacity: 0, y: 2 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 2 }}
                            transition={{ duration: 0.15 }}
                            className="block truncate text-[10px] text-muted-foreground/80"
                          >
                            {c.url}
                          </motion.span>
                        )}
                      </AnimatePresence>
                      {hoverUrl !== c.url && (
                        <span className="block truncate text-[10px] text-muted-foreground/60">{c.url}</span>
                      )}
                    </span>
                    <AnimatePresence>
                      {isSel && (
                        <motion.span
                          key="queued-badge"
                          initial="hidden"
                          animate="visible"
                          exit="hidden"
                          variants={scaleIn}
                          className="shrink-0"
                        >
                          <Badge className="relative overflow-hidden bg-rose-100 dark:bg-rose-950/50 text-[10px] text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800">
                            {/* Shimmer animation */}
                            <span
                              className="absolute inset-0 animate-[shimmer_2s_infinite] dark:via-white/10"
                              style={{
                                background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.3) 40%, rgba(255,255,255,0.4) 50%, rgba(255,255,255,0.3) 60%, transparent 100%)',
                                backgroundSize: '200% 100%',
                              }}
                            />
                            <Zap className="h-2.5 w-2.5 mr-0.5" />
                            queued
                          </Badge>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </motion.li>
              )
            })}
            {/* Enhanced empty state for filtered results */}
            {!visible.length && sorted.length > 0 && (
              <li className="p-10 text-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                  className="inline-flex flex-col items-center gap-2"
                >
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-muted/40 ring-1 ring-border/30">
                    <SquareDashed className="h-6 w-6 text-muted-foreground/50" />
                  </div>
                  <div className="text-xs font-medium text-muted-foreground">
                    No chapters match <span className="font-semibold text-foreground">"{filter}"</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground/60">
                    {sorted.length} chapters available — try a different search term
                  </div>
                  <button
                    onClick={() => setFilter('')}
                    className="mt-2 rounded-md bg-rose-50 dark:bg-rose-950/30 px-3 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors ring-1 ring-rose-200/30 dark:ring-rose-800/20"
                  >
                    Clear filter
                  </button>
                </motion.div>
              </li>
            )}
            {!sorted.length && (
              <li className="p-10 text-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3 }}
                  className="inline-flex flex-col items-center gap-2"
                >
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-muted/40 ring-1 ring-border/30">
                    <Sparkles className="h-6 w-6 text-muted-foreground/50" />
                  </div>
                  <div className="text-xs font-medium text-muted-foreground">
                    No chapters detected
                  </div>
                  <div className="text-[10px] text-muted-foreground/60">
                    Paste a manga URL to scan for chapters
                  </div>
                </motion.div>
              </li>
            )}
          </motion.ul>
        </div>
      </ScrollArea>
    </div>
  )
}
