'use client'

import { useEffect, useCallback } from 'react'
import { useTheme } from 'next-themes'
import { Header } from '@/components/manga/header'
import { Hero } from '@/components/manga/hero'
import { ParseCard } from '@/components/manga/parse-card'
import { ChapterSelector } from '@/components/manga/chapter-selector'
import { ProgressPanel } from '@/components/manga/progress-panel'
import { HistoryPanel } from '@/components/manga/history-panel'
import { DownloadsPanel } from '@/components/manga/downloads-panel'
import { Footer } from '@/components/manga/footer'
import { GlobalProgressOverlay } from '@/components/manga/global-progress-overlay'
import { DownloadToastWatcher } from '@/components/manga/download-toast-watcher'
import { MobileBottomNav, useMobileTab } from '@/components/manga/mobile-bottom-nav'
import { useSession } from '@/lib/session'
import { useDownloadStore } from '@/lib/store'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { staggerContainer, fadeUp } from '@/lib/motion'
import { BookOpen, ArrowDown, Keyboard } from 'lucide-react'

export default function HomePage() {
  const manga = useSession((s) => s.manga)
  const url = useSession((s) => s.url)
  const parsing = useSession((s) => s.parsing)
  const selected = useSession((s) => s.selected)
  const settings = useSession((s) => s.settings)
  const connected = useDownloadStore((s) => s.connected)
  const isDownloading = useDownloadStore((s) => s.isDownloading)
  const startDownload = useDownloadStore((s) => s.startDownload)
  const { theme, setTheme } = useTheme()
  const [mobileTab, setMobileTab] = useMobileTab()

  // Library count for the bottom nav badge
  const { data: libData } = useQuery<{ items: Array<{ id: string }> }>({
    queryKey: ['downloads'],
    queryFn: async () => {
      const res = await fetch('/api/downloads')
      if (!res.ok) return { items: [] }
      return res.json()
    },
    refetchInterval: 10000,
  })
  const libraryCount = libData?.items?.length ?? 0

  // Keyboard shortcuts
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Ctrl+Enter → Parse (if URL is set)
    if (e.ctrlKey && e.key === 'Enter') {
      e.preventDefault()
      const parseBtn = document.querySelector('[data-action="parse"]') as HTMLButtonElement
      if (parseBtn && !parseBtn.disabled) parseBtn.click()
    }
    // Ctrl+D → Start download (if manga loaded and not already downloading)
    if (e.ctrlKey && e.key === 'd') {
      e.preventDefault()
      if (manga && selected.size > 0 && connected && !isDownloading) {
        const list = manga.chapters
          .filter((c) => selected.has(c.number))
          .sort((a, b) => a.number - b.number)
        if (list.length) {
          startDownload({
            mangaUrl: manga.url,
            mangaTitle: manga.title,
            coverUrl: manga.coverUrl,
            chapters: list.map((c) => ({ url: c.url, title: c.title, number: c.number })),
            quality: settings.quality,
            workers: settings.workers,
            format: settings.format,
            session: (manga as any).session,
            pdfMetadata: settings.pdfMetadata,
            batchZip: settings.batchZip,
          })
        }
      }
    }
    // Ctrl+Shift+L → Cycle theme (light → dark → system → light)
    if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) {
      e.preventDefault()
      // Read current theme from DOM (avoids stale state from useTheme closure)
      const isDark = document.documentElement.classList.contains('dark')
      // Simple toggle: dark → light, light → dark
      setTheme(isDark ? 'light' : 'dark')
    }
    // Escape → Clear URL input
    if (e.key === 'Escape') {
      const urlInput = document.querySelector('[data-action="url-input"]') as HTMLInputElement
      if (urlInput && document.activeElement === urlInput) {
        urlInput.value = ''
        urlInput.dispatchEvent(new Event('input', { bubbles: true }))
      }
    }
  }, [manga, selected, connected, isDownloading, startDownload, settings, setTheme])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // Helper: should this column be visible on mobile?
  // On lg+ screens, all columns are always visible (lg:block).
  // On mobile, only the active tab's column is shown.
  const colClass = (tab: 'parse' | 'chapters' | 'library') =>
    `lg:block ${mobileTab === tab ? 'block' : 'hidden'}`

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-rose-50/40 via-background to-background dark:from-background dark:via-card/80 dark:to-background">
      <Header />

      <motion.main
        variants={staggerContainer(0.1, 0.05)}
        initial="hidden"
        animate="visible"
        className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-6 sm:py-6"
      >
        <motion.div variants={fadeUp}>
          <Hero />
        </motion.div>

        {/* Responsive 3-column layout — stacks vertically on mobile, 12-col grid on desktop.
            On mobile (< lg), only the active tab column is shown, controlled by MobileBottomNav. */}
        <motion.div variants={fadeUp} className="mt-4 sm:mt-6 grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
          {/* Left column: URL + settings + history */}
          <div className={`space-y-4 sm:space-y-6 lg:col-span-4 ${colClass('parse')}`}>
            <ParseCard />
            <HistoryPanel />
          </div>

          {/* Center column: chapters + progress */}
          <div className={`space-y-4 sm:space-y-6 lg:col-span-5 ${colClass('chapters')}`}>
            {manga ? <ChapterSelector /> : <EmptyChapterCard />}
            <ProgressPanel />
          </div>

          {/* Right column: library */}
          <div className={`lg:col-span-3 ${colClass('library')}`}>
            <DownloadsPanel />
          </div>
        </motion.div>
      </motion.main>

      <Footer />
      <GlobalProgressOverlay />
      <DownloadToastWatcher />
      <MobileBottomNav
        active={mobileTab}
        onChange={setMobileTab}
        chaptersCount={manga ? manga.chapters.length : 0}
        libraryCount={libraryCount}
        downloading={isDownloading}
      />
      {/* Bottom padding spacer so content doesn't hide behind the mobile nav */}
      <div className="h-16 lg:hidden" aria-hidden />
    </div>
  )
}

function EmptyChapterCard() {
  return (
    <div className="gradient-border rounded-2xl border border-dashed border-border/60 bg-gradient-to-br from-rose-50/30 via-card/60 to-pink-50/20 p-10 text-center dark:from-card dark:via-card dark:to-card">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-500 dark:bg-rose-950/50 dark:text-rose-400">
        <BookOpen className="h-7 w-7" />
      </div>
      <h3 className="text-sm font-bold text-foreground">No manga loaded yet</h3>
      <p className="mx-auto mt-1.5 max-w-sm text-xs text-muted-foreground leading-relaxed">
        Paste a manga series URL on the left and hit{' '}
        <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 dark:bg-rose-950/50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-400">
          Parse
        </span>{' '}
        or search{' '}
        <span className="inline-flex items-center gap-0.5 rounded bg-violet-100 dark:bg-violet-950/50 px-1.5 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-400">
          MangaDex
        </span>{' '}
        to load chapters here.
      </p>
      <div className="mt-4 flex items-center justify-center gap-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1 rounded-md bg-muted/50 px-2 py-1">
          <Keyboard className="h-3 w-3" />
          Keyboard shortcuts available
        </span>
        <span className="flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-2 py-1 text-emerald-700 dark:text-emerald-400">
          <ArrowDown className="h-3 w-3" />
          Ctrl+D to start download
        </span>
      </div>
    </div>
  )
}
