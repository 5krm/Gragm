'use client'

import { BookOpenCheck, Github, Heart } from 'lucide-react'

export function Footer() {
  return (
    <footer className="mt-auto border-t border-rose-100 bg-white/60">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2">
          <BookOpenCheck className="h-4 w-4 text-rose-500" />
          <span>
            <span className="font-bold text-slate-700">MangaGrabber</span> · Hybrid Fast Downloader
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline">For personal use · respect each site&apos;s ToS</span>
          <span className="flex items-center gap-1">
            Built with <Heart className="h-3 w-3 fill-rose-500 text-rose-500" /> &amp; Next.js
          </span>
          <Github className="h-3.5 w-3.5" />
        </div>
      </div>
    </footer>
  )
}
