'use client'

import { create } from 'zustand'
import type { MangaInfo, Chapter, BypassSession, PdfMetadata } from '@shared/types'

export type DownloadFormat = 'pdf' | 'cbz' | 'zip'

interface Settings {
  quality: number // 1-100
  workers: number // concurrency
  format: DownloadFormat
  pdfMetadata: PdfMetadata
  batchZip: boolean // pack all chapters into single ZIP
}

interface SessionState {
  url: string
  setUrl: (u: string) => void

  /** Active search language code: 'ar', 'en', 'all', etc. Drives unified search. */
  searchLang: string
  setSearchLang: (l: string) => void

  parsing: boolean
  bypassing: boolean
  bypassStage: string | null
  parseError: string | null
  manga: (MangaInfo & { mangaId?: string; warning?: string; session?: BypassSession; bypassUsed?: boolean }) | null

  settings: Settings
  setSettings: (s: Partial<Settings>) => void

  selected: Set<number> // selected chapter numbers
  toggle: (n: number) => void
  selectAll: () => void
  selectNone: () => void
  selectRange: (start: number, end: number) => void
  invert: () => void

  setManga: (m: SessionState['manga']) => void
  setParsing: (p: boolean, err?: string | null) => void
  setBypassing: (b: boolean, stage?: string | null) => void
  resetSelection: () => void
}

export const useSession = create<SessionState>((set, get) => ({
  url: '',
  setUrl: (u) => set({ url: u }),

  searchLang: 'ar',
  setSearchLang: (l) => set({ searchLang: l }),

  parsing: false,
  bypassing: false,
  bypassStage: null,
  parseError: null,
  manga: null,

  settings: {
    quality: 80,
    workers: 16,
    format: 'pdf',
    pdfMetadata: { title: '', author: '', subject: '', creator: 'MangaGrabber' },
    batchZip: false,
  },
  setSettings: (s) => set({ settings: { ...get().settings, ...s } }),

  selected: new Set(),

  toggle: (n) => {
    const next = new Set(get().selected)
    if (next.has(n)) next.delete(n)
    else next.add(n)
    set({ selected: next })
  },
  selectAll: () => {
    const ch = get().manga?.chapters ?? []
    set({ selected: new Set(ch.map((c) => c.number)) })
  },
  selectNone: () => set({ selected: new Set() }),
  selectRange: (start, end) => {
    const ch = get().manga?.chapters ?? []
    const lo = Math.min(start, end)
    const hi = Math.max(start, end)
    const next = new Set(get().selected)
    for (const c of ch) {
      if (c.number >= lo && c.number <= hi) next.add(c.number)
    }
    set({ selected: next })
  },
  invert: () => {
    const ch = get().manga?.chapters ?? []
    const sel = get().selected
    const next = new Set<number>()
    for (const c of ch) if (!sel.has(c.number)) next.add(c.number)
    set({ selected: next })
  },

  setManga: (m) =>
    set({
      manga: m,
      selected: new Set(m?.chapters.map((c) => c.number) ?? []),
      bypassing: false,
      bypassStage: null,
    }),
  setParsing: (p, err = null) => set({ parsing: p, parseError: err }),
  setBypassing: (b, stage = null) => set({ bypassing: b, bypassStage: stage }),
  resetSelection: () => set({ selected: new Set() }),
}))

export function selectedChapters(manga: MangaInfo | null, sel: Set<number>): Chapter[] {
  if (!manga) return []
  return manga.chapters.filter((c) => sel.has(c.number))
}
