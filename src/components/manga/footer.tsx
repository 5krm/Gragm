'use client'

import { BookOpenCheck, Heart, Code2, ShieldCheck, Cpu, Search } from 'lucide-react'
import { motion } from 'framer-motion'

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border/40 bg-gradient-to-b from-card/60 to-card/40">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 sm:flex-row sm:px-6">
        <div className="flex items-center gap-3">
          <motion.div
            whileHover={{ scale: 1.1, transition: { duration: 0.15 } }}
            className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-500 dark:text-rose-400 shadow-sm"
          >
            <BookOpenCheck className="h-4 w-4" />
          </motion.div>
          <div>
            <span className="font-bold text-foreground text-sm">Manga<span className="text-rose-600 dark:text-rose-400">Grabber</span></span>
            <span className="text-muted-foreground text-xs"> · Hybrid Fast Downloader</span>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <ShieldCheck className="h-3 w-3 text-emerald-500 dark:text-emerald-400" />
            For personal use · respect each site&apos;s ToS
          </span>
          <span className="hidden sm:flex items-center gap-1">
            <Search className="h-3 w-3 text-violet-500 dark:text-violet-400" />
            MangaDex search
          </span>
          <span className="hidden sm:flex items-center gap-1">
            <Code2 className="h-3 w-3" />
            Next.js + Socket.io + Prisma
          </span>
          <span className="flex items-center gap-1">
            <Cpu className="h-3 w-3 text-amber-500 dark:text-amber-400" />
            Puppeteer CF bypass
          </span>
          <span className="flex items-center gap-1">
            Built with <Heart className="h-3 w-3 fill-rose-500 text-rose-500 dark:fill-rose-400 dark:text-rose-400" /> &amp; TypeScript
          </span>
        </div>
      </div>
    </footer>
  )
}
