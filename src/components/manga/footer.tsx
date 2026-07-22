'use client'

import { BookOpenCheck, Heart } from 'lucide-react'

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border/40 bg-card/60">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
        <div className="flex items-center gap-2">
          <BookOpenCheck className="h-4 w-4 text-rose-500 dark:text-rose-400" />
          <span>
            <span className="font-bold text-foreground">MangaGrabber</span> · Hybrid Fast Downloader
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline">For personal use · respect each site&apos;s ToS</span>
          <span className="flex items-center gap-1">
            Built with <Heart className="h-3 w-3 fill-rose-500 text-rose-500 dark:fill-rose-400 dark:text-rose-400" /> &amp; Next.js
          </span>
        </div>
      </div>
    </footer>
  )
}
