'use client'

import { useMemo, useState } from 'react'
import { CheckCheck, Square, SquareDashed, ListChecks, ArrowRightLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useSession, selectedChapters } from '@/lib/session'

export function ChapterSelector() {
  const { manga, selected, toggle, selectAll, selectNone, selectRange, invert, settings } =
    useSession()
  const [rangeStart, setRangeStart] = useState('')
  const [rangeEnd, setRangeEnd] = useState('')

  const sorted = useMemo(
    () => (manga ? [...manga.chapters].sort((a, b) => a.number - b.number) : []),
    [manga],
  )

  if (!manga) return null

  const chosen = selectedChapters(manga, selected)
  const totalImages = chosen.length // chapter-level only here
  const applyRange = () => {
    const a = parseFloat(rangeStart)
    const b = parseFloat(rangeEnd)
    if (Number.isNaN(a) || Number.isNaN(b)) return
    selectRange(a, b)
  }

  return (
    <div className="flex h-full flex-col rounded-2xl border border-rose-100 bg-white shadow-sm shadow-rose-100/40">
      <div className="flex items-center justify-between border-b border-slate-100 p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600">
            <ListChecks className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Chapters</h3>
            <p className="text-[11px] text-slate-500">
              {selected.size} of {manga.chapters.length} selected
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

      <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 bg-rose-50/40 p-3">
        <div className="flex flex-col gap-1">
          <Label className="text-[10px] uppercase tracking-wide text-slate-500">From</Label>
          <Input
            value={rangeStart}
            onChange={(e) => setRangeStart(e.target.value)}
            placeholder="1"
            className="h-8 w-24 text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-[10px] uppercase tracking-wide text-slate-500">To</Label>
          <Input
            value={rangeEnd}
            onChange={(e) => setRangeEnd(e.target.value)}
            placeholder="50"
            className="h-8 w-24 text-xs"
          />
        </div>
        <Button size="sm" className="h-8 bg-rose-600 text-xs hover:bg-rose-700" onClick={applyRange}>
          Select range
        </Button>
        <div className="ml-auto flex items-center gap-1 text-[11px] text-slate-500">
          <Badge variant="outline" className="border-rose-200 bg-white text-rose-700">
            q={settings.quality}
          </Badge>
          <Badge variant="outline" className="border-amber-200 bg-white text-amber-700">
            workers={settings.workers}
          </Badge>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="max-h-[28rem]">
          <ul className="divide-y divide-slate-50">
            {sorted.map((c) => {
              const isSel = selected.has(c.number)
              return (
                <li key={c.url}>
                  <button
                    type="button"
                    onClick={() => toggle(c.number)}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                      isSel ? 'bg-rose-50/70 hover:bg-rose-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-all ${
                        isSel
                          ? 'border-rose-500 bg-rose-500 text-white'
                          : 'border-slate-300 bg-white text-transparent'
                      }`}
                    >
                      <CheckCheck className="h-3 w-3" />
                    </span>
                    <span className="grid h-9 w-7 shrink-0 place-items-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-600">
                      {c.number || '?'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-slate-800">
                        {c.title}
                      </span>
                      <span className="block truncate text-[10px] text-slate-400">{c.url}</span>
                    </span>
                    {isSel && (
                      <Badge className="shrink-0 bg-rose-100 text-[10px] text-rose-700">queued</Badge>
                    )}
                  </button>
                </li>
              )
            })}
            {!sorted.length && (
              <li className="p-8 text-center text-xs text-slate-400">
                <SquareDashed className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                No chapters detected.
              </li>
            )}
          </ul>
        </div>
      </ScrollArea>
    </div>
  )
}
