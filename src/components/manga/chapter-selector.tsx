'use client'

import { useMemo, useState } from 'react'
import {
  CheckCheck,
  Square,
  SquareDashed,
  ListChecks,
  ArrowRightLeft,
  BookOpen,
  Search,
  X,
  Zap,
  SkipForward,
  Rewind,
  ArrowDownAZ,
  ArrowUpZA,
  FileText,
  HardDrive,
  Hash,
  Sparkles,
  Layers,
  ChevronsUpDown,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useSession, selectedChapters } from '@/lib/session'
import { staggerContainer, slideInLeft, EASE_OUT } from '@/lib/motion'
import { useI18n } from '@/lib/i18n'

export function ChapterSelector() {
  const { manga, selected, toggle, selectAll, selectNone, selectRange, invert, settings } =
    useSession()
  const { t } = useI18n()
  const [rangeStart, setRangeStart] = useState('')
  const [rangeEnd, setRangeEnd] = useState('')
  const [filter, setFilter] = useState('')
  const [sortAsc, setSortAsc] = useState(true)
  const [lastClicked, setLastClicked] = useState<number | null>(null)

  const sorted = useMemo(
    () => manga ? [...manga.chapters].sort((a, b) => sortAsc ? a.number - b.number : b.number - a.number) : [],
    [manga, sortAsc],
  )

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

  // Quick presets
  const selectFirst10 = () => {
    const first10 = [...manga.chapters].sort((a, b) => a.number - b.number).slice(0, 10).map((c) => c.number)
    useSession.setState({ selected: new Set(first10) })
  }
  const selectLatest10 = () => {
    const latest10 = [...manga.chapters].sort((a, b) => a.number - b.number).slice(-10).map((c) => c.number)
    useSession.setState({ selected: new Set(latest10) })
  }

  const handleChapterClick = (chapterNum: number, e: React.MouseEvent) => {
    if (e.shiftKey && lastClicked !== null) {
      selectRange(Math.min(lastClicked, chapterNum), Math.max(lastClicked, chapterNum))
    } else {
      toggle(chapterNum)
    }
    setLastClicked(chapterNum)
  }

  const selectedCount = selected.size
  const totalChapters = manga.chapters.length
  const estimatedPages = chosen.length * 40
  const estimatedSizeMB = estimatedPages * 0.5

  const formatEstSize = (mb: number) => {
    if (mb < 1) return `${Math.round(mb * 1024)} KB`
    if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`
    return `${Math.round(mb)} MB`
  }

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/50 bg-card shadow-sm">
      {/* Header — Step 3 indicator */}
      <div className="flex items-center justify-between border-b border-border/50 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600 text-white">
            <ListChecks className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-rose-500 dark:text-rose-400">{t('chapters.step')}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t('chapters.step.label')}</span>
            </div>
            <h3 className="text-sm font-bold text-foreground">
              {t('chapters.selected', { count: selectedCount, total: totalChapters })}
            </h3>
          </div>
        </div>
        {/* Compact icon-only toolbar */}
        <div className="flex items-center gap-0.5">
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={selectAll}>
                  <CheckCheck className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">{t('chapters.selectAll')}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={selectNone}>
                  <Square className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">{t('chapters.selectNone')}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={invert}>
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">{t('chapters.invert')}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <div className="mx-1 h-5 w-px bg-border/50" />
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 gap-1 px-2 text-xs"
                  onClick={() => setSortAsc(!sortAsc)}
                >
                  {sortAsc ? <ArrowDownAZ className="h-3.5 w-3.5" /> : <ArrowUpZA className="h-3.5 w-3.5" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {sortAsc ? t('chapters.newestFirst') : t('chapters.oldestFirst')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Manga title bar */}
      <div className="flex items-center gap-2 border-b border-border/50 bg-gradient-to-r from-rose-50/40 to-pink-50/30 dark:from-rose-950/20 dark:to-pink-950/10 p-3">
        <BookOpen className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
        <span className="truncate text-xs font-bold text-foreground" title={manga.title}>{manga.title}</span>
        {manga.site && (
          <Badge variant="outline" className="ml-auto shrink-0 text-[9px] h-4 px-1.5 bg-card border-border/60 text-muted-foreground">
            {manga.site}
          </Badge>
        )}
      </div>

      {/* ─── Big prominent quick-select chips ─── */}
      <div className="border-b border-border/40 bg-muted/10 p-3 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          <Zap className="h-3 w-3 text-amber-500" />
          {t('chapters.quickSelect')}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <motion.button
            whileHover={{ y: -1, transition: { duration: 0.12 } }}
            whileTap={{ scale: 0.97, transition: { duration: 0.08 } }}
            onClick={selectAll}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-border/60 bg-background px-2 py-2.5 text-[11px] font-semibold text-foreground transition-colors hover:border-rose-300 hover:bg-rose-50/40 dark:hover:border-rose-700 dark:hover:bg-rose-950/20"
          >
            <CheckCheck className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
            {t('chapters.all')}
            <span className="text-[9px] text-muted-foreground">({totalChapters})</span>
          </motion.button>
          <motion.button
            whileHover={{ y: -1, transition: { duration: 0.12 } }}
            whileTap={{ scale: 0.97, transition: { duration: 0.08 } }}
            onClick={selectFirst10}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-border/60 bg-background px-2 py-2.5 text-[11px] font-semibold text-foreground transition-colors hover:border-rose-300 hover:bg-rose-50/40 dark:hover:border-rose-700 dark:hover:bg-rose-950/20"
          >
            <Rewind className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
            {t('chapters.first10')}
          </motion.button>
          <motion.button
            whileHover={{ y: -1, transition: { duration: 0.12 } }}
            whileTap={{ scale: 0.97, transition: { duration: 0.08 } }}
            onClick={selectLatest10}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-border/60 bg-background px-2 py-2.5 text-[11px] font-semibold text-foreground transition-colors hover:border-rose-300 hover:bg-rose-50/40 dark:hover:border-rose-700 dark:hover:bg-rose-950/20"
          >
            <SkipForward className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
            {t('chapters.latest10')}
          </motion.button>
          <motion.button
            whileHover={{ y: -1, transition: { duration: 0.12 } }}
            whileTap={{ scale: 0.97, transition: { duration: 0.08 } }}
            onClick={selectNone}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-border/60 bg-background px-2 py-2.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-border hover:bg-muted/40"
          >
            <X className="h-3.5 w-3.5" />
            {t('chapters.clear')}
          </motion.button>
        </div>

        {/* Inline range selector — single clean row */}
        <div className="flex items-center gap-1.5 rounded-lg border border-border/50 bg-background/60 p-1.5">
          <Layers className="h-3.5 w-3.5 ms-1 text-muted-foreground shrink-0" />
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground shrink-0">{t('chapters.range')}</span>
          <Input
            value={rangeStart}
            onChange={(e) => setRangeStart(e.target.value)}
            placeholder={t('chapters.rangeFrom')}
            className="h-7 w-full text-xs bg-background"
            inputMode="decimal"
          />
          <ChevronsUpDown className="h-3 w-3 text-muted-foreground shrink-0" />
          <Input
            value={rangeEnd}
            onChange={(e) => setRangeEnd(e.target.value)}
            placeholder={t('chapters.rangeTo')}
            className="h-7 w-full text-xs bg-background"
            inputMode="decimal"
          />
          <Button
            size="sm"
            className="h-7 shrink-0 bg-rose-600 dark:bg-rose-500 text-[11px] hover:bg-rose-700 dark:hover:bg-rose-600"
            onClick={applyRange}
            disabled={!rangeStart || !rangeEnd}
          >
            {t('chapters.apply')}
          </Button>
        </div>
      </div>

      {/* Chapter filter */}
      {sorted.length > 8 && (
        <div className="border-b border-border/30 bg-muted/20 p-2.5">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t('chapters.filterPlaceholder')}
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
            {filter.trim() && (
              <Badge variant="outline" className="absolute right-8 top-1/2 -translate-y-1/2 text-[9px] h-4 px-1 bg-background border-border/40 text-muted-foreground">
                {visible.length}/{sorted.length}
              </Badge>
            )}
          </div>
        </div>
      )}

      {/* Chapter list — bigger touch targets, cleaner selected state */}
      <ScrollArea className="min-h-0 flex-1">
        <div className="max-h-[26rem]">
          <motion.ul
            variants={staggerContainer(0.02, 0.03)}
            initial="hidden"
            animate="visible"
            className="divide-y divide-border/40"
          >
            {visible.map((c) => {
              const isSel = selected.has(c.number)
              return (
                <motion.li key={c.url} variants={slideInLeft} layout>
                  <motion.button
                    type="button"
                    onClick={(e) => handleChapterClick(c.number, e)}
                    whileTap={{ scale: 0.995 }}
                    className={`group relative flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                      isSel
                        ? 'bg-gradient-to-r from-rose-50/70 to-pink-50/30 dark:from-rose-950/30 dark:to-pink-950/10'
                        : 'hover:bg-accent/40'
                    }`}
                  >
                    {/* Checkbox — bigger, clearer */}
                    <motion.span
                      animate={{ scale: isSel ? 1 : 0.9 }}
                      transition={{ duration: 0.15, ease: EASE_OUT }}
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition-all ${
                        isSel
                          ? 'border-rose-500 bg-rose-500 dark:border-rose-500 dark:bg-rose-600 text-white'
                          : 'border-border bg-card text-transparent group-hover:border-rose-400 dark:group-hover:border-rose-600'
                      }`}
                    >
                      <CheckCheck className="h-3 w-3" />
                    </motion.span>
                    {/* Chapter number pill */}
                    <span className={`grid h-8 w-9 shrink-0 place-items-center rounded-lg text-[11px] font-bold tabular-nums transition-all ${
                      isSel
                        ? 'bg-gradient-to-br from-rose-400 to-pink-500 dark:from-rose-500 dark:to-pink-600 text-white shadow-sm'
                        : 'bg-muted text-muted-foreground group-hover:bg-rose-100 dark:group-hover:bg-rose-950/50 group-hover:text-rose-600 dark:group-hover:text-rose-400'
                    }`}>
                      {c.number || '?'}
                    </span>
                    {/* Title */}
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-xs font-semibold transition-colors ${
                        isSel
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-foreground group-hover:text-rose-700 dark:group-hover:text-rose-400'
                      }`}>
                        {c.title}
                      </span>
                      <span className="block truncate text-[10px] text-muted-foreground/50">{c.url}</span>
                    </span>
                    {/* Queued badge */}
                    <AnimatePresence>
                      {isSel && (
                        <motion.span
                          key="queued-badge"
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.8 }}
                          transition={{ duration: 0.15, ease: EASE_OUT }}
                          className="shrink-0"
                        >
                          <Badge className="bg-rose-100 dark:bg-rose-950/50 text-[10px] text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800">
                            <Zap className="h-2.5 w-2.5 me-0.5" />
                            {t('chapters.queued')}
                          </Badge>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>
                </motion.li>
              )
            })}
            {/* Empty states */}
            {!visible.length && sorted.length > 0 && (
              <li className="p-10 text-center">
                <div className="inline-flex flex-col items-center gap-2">
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-muted/40 ring-1 ring-border/30">
                    <SquareDashed className="h-6 w-6 text-muted-foreground/50" />
                  </div>
                  <div className="text-xs font-medium text-muted-foreground">
                    {t('chapters.noMatch', { filter })}
                  </div>
                  <button
                    onClick={() => setFilter('')}
                    className="mt-2 rounded-md bg-rose-50 dark:bg-rose-950/30 px-3 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors ring-1 ring-rose-200/30 dark:ring-rose-800/20"
                  >
                    {t('chapters.clearFilter')}
                  </button>
                </div>
              </li>
            )}
            {!sorted.length && (
              <li className="p-10 text-center">
                <div className="inline-flex flex-col items-center gap-2">
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-muted/40 ring-1 ring-border/30">
                    <Sparkles className="h-6 w-6 text-muted-foreground/50" />
                  </div>
                  <div className="text-xs font-medium text-muted-foreground">
                    {t('chapters.noneDetected')}
                  </div>
                  <div className="text-[10px] text-muted-foreground/60">
                    {t('chapters.searchToLoad')}
                  </div>
                </div>
              </li>
            )}
          </motion.ul>
        </div>
      </ScrollArea>

      {/* Sticky bottom selection summary bar */}
      <AnimatePresence>
        {selectedCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="border-t border-border/50 bg-gradient-to-r from-rose-50/80 via-pink-50/60 to-fuchsia-50/40 dark:from-rose-950/40 dark:via-pink-950/25 dark:to-fuchsia-950/15 backdrop-blur-sm"
          >
            <div className="flex items-center gap-2 p-2.5 text-[11px]">
              <span className="flex items-center gap-1 rounded-md bg-rose-100 dark:bg-rose-950/50 px-2 py-1 font-bold text-rose-700 dark:text-rose-400 ring-1 ring-rose-200/40 dark:ring-rose-800/30">
                <Hash className="h-3 w-3" />
                {selectedCount}
              </span>
              <span className="hidden sm:flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1 font-semibold text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-200/30 dark:ring-emerald-800/20">
                <FileText className="h-3 w-3" />
                ~{estimatedPages}p
              </span>
              <span className="hidden sm:flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/40 px-2 py-1 font-semibold text-amber-600 dark:text-amber-400 ring-1 ring-amber-200/30 dark:ring-amber-800/20">
                <HardDrive className="h-3 w-3" />
                ~{formatEstSize(estimatedSizeMB)}
              </span>
              <span className="ml-auto text-[10px] text-muted-foreground hidden md:inline">
                {t('chapters.shiftRange')}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
