'use client'

import { useMemo, useState } from 'react'
import { CheckCheck, Square, SquareDashed, ListChecks, ArrowRightLeft, BookOpen, Search, X, Zap, SkipForward, Rewind } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useSession, selectedChapters } from '@/lib/session'
import { staggerContainer, slideInLeft, scaleIn } from '@/lib/motion'

export function ChapterSelector() {
  const { manga, selected, toggle, selectAll, selectNone, selectRange, invert, settings } =
    useSession()
  const [rangeStart, setRangeStart] = useState('')
  const [rangeEnd, setRangeEnd] = useState('')
  const [filter, setFilter] = useState('')

  const sorted = useMemo(
    () => (manga ? [...manga.chapters].sort((a, b) => a.number - b.number) : []),
    [manga],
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
    const first10 = sorted.slice(0, 10).map((c) => c.number)
    useSession.setState({ selected: new Set(first10) })
  }
  const selectLatest10 = () => {
    const latest10 = sorted.slice(-10).map((c) => c.number)
    useSession.setState({ selected: new Set(latest10) })
  }

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/50 bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border/50 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
            <ListChecks className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Chapters</h3>
            <p className="text-[11px] text-muted-foreground">
              {selected.size} of {manga.chapters.length} selected
              {filter.trim() && <span className="ml-1 text-rose-600 dark:text-rose-400">· {visible.length} match</span>}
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
        {/* Quick presets */}
        <div className="flex items-center gap-1.5 ml-auto">
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1 px-2 text-[11px] border-border/60"
            onClick={selectFirst10}
            title="Select first 10 chapters"
          >
            <Rewind className="h-3 w-3" /> First 10
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1 px-2 text-[11px] border-border/60"
            onClick={selectLatest10}
            title="Select latest 10 chapters"
          >
            <SkipForward className="h-3 w-3" /> Latest 10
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
                    onClick={() => toggle(c.number)}
                    whileTap={{ scale: 0.99 }}
                    className={`group flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover-lift ${
                      isSel ? 'bg-gradient-to-r from-rose-50/70 to-pink-50/30 dark:from-rose-950/30 dark:to-pink-950/10 hover:bg-rose-50 dark:hover:bg-rose-950/30' : 'hover:bg-accent/50'
                    }`}
                  >
                    <motion.span
                      animate={{ scale: isSel ? 1 : 0.92 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-all ${
                        isSel
                          ? 'border-rose-500 bg-rose-500 dark:bg-rose-600 text-white'
                          : 'border-border bg-card text-transparent group-hover:border-rose-300 dark:group-hover:border-rose-700'
                      }`}
                    >
                      <CheckCheck className="h-3 w-3" />
                    </motion.span>
                    <span className="grid h-9 w-7 shrink-0 place-items-center rounded-md bg-gradient-to-br from-muted to-muted/80 text-[11px] font-bold text-muted-foreground tabular-nums">
                      {c.number || '?'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-foreground group-hover:text-rose-700 dark:group-hover:text-rose-400 transition-colors">
                        {c.title}
                      </span>
                      <span className="block truncate text-[10px] text-muted-foreground/60">{c.url}</span>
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
                          <Badge className="bg-rose-100 dark:bg-rose-950/50 text-[10px] text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800">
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
            {!visible.length && sorted.length > 0 && (
              <li className="p-8 text-center">
                <SquareDashed className="mx-auto mb-2 h-6 w-6 text-muted-foreground/50" />
                <p className="text-xs font-medium text-muted-foreground">No chapters match "{filter}"</p>
                <button
                  onClick={() => setFilter('')}
                  className="mt-2 text-[11px] text-rose-600 hover:underline dark:text-rose-400"
                >
                  Clear filter
                </button>
              </li>
            )}
            {!sorted.length && (
              <li className="p-8 text-center text-xs text-muted-foreground">
                <SquareDashed className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
                No chapters detected.
              </li>
            )}
          </motion.ul>
        </div>
      </ScrollArea>
    </div>
  )
}
