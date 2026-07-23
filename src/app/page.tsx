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
import { AnnouncementBanner } from '@/components/site/announcement-banner'
import { AdSlot } from '@/components/site/ad-slot'
import { CustomHeaderHtml } from '@/components/site/custom-header-html'
import { useSession } from '@/lib/session'
import { useDownloadStore } from '@/lib/store'
import { useQuery } from '@tanstack/react-query'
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

  // Library count for the bottom nav badge — shares the 'downloads' query cache
  // with DownloadsPanel, so this just reads from cache instead of refetching.
  const { data: libData } = useQuery<{ items: Array<{ id: string }> }>({
    queryKey: ['downloads'],
    queryFn: async () => {
      const res = await fetch('/api/downloads')
      if (!res.ok) return { items: [] }
      return res.json()
    },
    // Only refetch when downloading (the DownloadsPanel drives cache invalidation otherwise)
    refetchInterval: isDownloading ? 5000 : false,
    staleTime: 60000,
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
    <div className="flex min-h-screen flex-col bg-background">
      <AnnouncementBanner />
      <Header />
      <CustomHeaderHtml />
      <AdSlot placement="home-top" />

      <main
        className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 sm:px-6 sm:py-6"
      >
        <Hero />

        {/* Responsive 3-column layout — stacks vertically on mobile, 12-col grid on desktop.
            On mobile (< lg), only the active tab column is shown, controlled by MobileBottomNav.
            Columns stretch to equal height so the footer sits naturally at the bottom. */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-6 sm:gap-5 lg:grid-cols-12 lg:items-start">
          {/* Left column: URL + settings + history */}
          <div className={`flex flex-col gap-4 sm:gap-5 lg:col-span-4 ${colClass('parse')}`}>
            <ParseCard />
            <HistoryPanel />
          </div>

          {/* Center column: chapters + progress */}
          <div className={`flex flex-col gap-4 sm:gap-5 lg:col-span-5 ${colClass('chapters')}`}>
            {manga ? <ChapterSelector /> : <EmptyChapterCard />}
            <ProgressPanel />
          </div>

          {/* Right column: library */}
          <div className={`lg:col-span-3 ${colClass('library')}`}>
            <DownloadsPanel />
          </div>
        </div>

        <AdSlot placement="inline" className="mt-4" />
        <AdSlot placement="home-bottom" className="mt-4" />
      </main>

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
    <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-lg bg-gradient-to-br from-rose-50 to-pink-50 dark:from-rose-950/40 dark:to-pink-950/40 text-rose-500 dark:text-rose-400">
        <BookOpen className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-foreground">Search for a manga to begin</h3>
      <p className="mx-auto mt-1.5 max-w-sm text-xs text-muted-foreground leading-relaxed">
        Pick a language on the left, type a title, and we&apos;ll search every working site for you.
        Click a result to load its chapters here.
      </p>
      <div className="mt-4 flex items-center justify-center gap-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1 rounded-md border border-border px-2 py-1">
          <Keyboard className="h-3 w-3" />
          Keyboard shortcuts available
        </span>
        <span className="flex items-center gap-1 rounded-md border border-border px-2 py-1">
          <ArrowDown className="h-3 w-3" />
          Ctrl+D to start download
        </span>
      </div>
    </div>
  )
}
