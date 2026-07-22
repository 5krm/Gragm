'use client'

import { useState, useEffect } from 'react'
import {
  BookOpenCheck,
  Heart,
  Code2,
  ShieldCheck,
  Cpu,
  Search,
  HardDriveDownload,
  FileText,
  Timer,
  ArrowUpRight,
  Github,
} from 'lucide-react'
import { motion } from 'framer-motion'
import { Badge } from '@/components/ui/badge'
import { formatBytes } from '@/lib/format'
import { scaleIn, EASE_OUT } from '@/lib/motion'

interface FooterStats {
  totalDownloads: number
  totalPages: number
  totalSize: number
}

/* ─── Animated SVG Logo ─── */
function AnimatedLogo() {
  return (
    <motion.div
      whileHover={{ scale: 1.1, transition: { duration: 0.15 } }}
      className="grid h-9 w-9 place-items-center rounded-lg bg-rose-50 dark:bg-rose-950/50 shadow-sm relative overflow-hidden"
    >
      {/* Rotating ring behind the icon */}
      <motion.svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        className="absolute inset-0"
        animate={{ rotate: 360 }}
        transition={{ duration: 20, ease: 'linear', repeat: Infinity }}
      >
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          strokeWidth="1"
          stroke="currentColor"
          className="text-rose-300 dark:text-rose-700"
          strokeDasharray="4 8"
        />
      </motion.svg>
      <BookOpenCheck className="h-4 w-4 text-rose-500 dark:text-rose-400 relative z-10" />
    </motion.div>
  )
}

/* ─── Stats summary line ─── */
function StatsSummary() {
  const [stats, setStats] = useState<FooterStats | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/downloads/stats')
        if (res.ok) {
          const data = await res.json()
          setStats(data)
        }
      } catch {
        // ignore — footer is non-critical
      }
    }
    load()
    const id = setInterval(load, 15000)
    return () => clearInterval(id)
  }, [])

  if (!stats || stats.totalDownloads === 0) return null

  return (
    <motion.div
      variants={scaleIn}
      initial="hidden"
      animate="visible"
      className="flex items-center gap-2 text-[11px] text-muted-foreground"
    >
      <span className="flex items-center gap-1 rounded-md bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 font-semibold text-rose-600 dark:text-rose-400">
        <HardDriveDownload className="h-3 w-3" />
        {stats.totalDownloads} downloads
      </span>
      <span className="flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
        <FileText className="h-3 w-3" />
        {stats.totalPages.toLocaleString()} pages
      </span>
      <span className="flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 font-semibold text-amber-600 dark:text-amber-400">
        <Timer className="h-3 w-3" />
        {formatBytes(stats.totalSize)}
      </span>
    </motion.div>
  )
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-border/40 bg-gradient-to-b from-card/60 to-card/40">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
        {/* Left: Logo + brand + version */}
        <div className="flex items-center gap-3">
          <AnimatedLogo />
          <div className="flex items-center gap-2">
            <span className="font-bold text-foreground text-sm">
              Manga<span className="text-rose-600 dark:text-rose-400">Grabber</span>
            </span>
            <Badge variant="outline" className="text-[10px] h-5 px-1.5 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-bold">
              v1.0
            </Badge>
          </div>
        </div>

        {/* Center: Stats summary */}
        <StatsSummary />

        {/* Right: Tech badges + links */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <ShieldCheck className="h-3 w-3 text-emerald-500 dark:text-emerald-400" />
            Personal use · respect ToS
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

          {/* Quick links with icons */}
          <div className="flex items-center gap-1.5 border-l border-border/40 pl-3">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="grid h-5 w-5 place-items-center rounded text-muted-foreground hover:text-foreground transition-colors"
              title="Source"
            >
              <Github className="h-3 w-3" />
            </a>
            <a
              href="#top"
              className="grid h-5 w-5 place-items-center rounded text-muted-foreground hover:text-foreground transition-colors"
              title="Back to top"
              onClick={(e) => {
                e.preventDefault()
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
