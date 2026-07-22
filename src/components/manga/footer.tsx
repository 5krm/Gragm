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
  ArrowUp,
  Github,
  Keyboard,
  Zap,
  Activity,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Badge } from '@/components/ui/badge'
import { formatBytes } from '@/lib/format'
import { scaleIn, EASE_OUT } from '@/lib/motion'
import { KeyboardShortcutsDialog } from '@/components/manga/keyboard-shortcuts-dialog'

interface FooterStats {
  totalDownloads: number
  totalPages: number
  totalSize: number
}

/* ─── Animated SVG Logo (more prominent) ─── */
function AnimatedLogo() {
  return (
    <motion.div
      whileHover={{ scale: 1.15, transition: { duration: 0.15 } }}
      className="grid h-10 w-10 place-items-center rounded-lg bg-rose-50 dark:bg-rose-950/50 shadow-md relative overflow-hidden ring-1 ring-rose-200/50 dark:ring-rose-800/40"
    >
      {/* Rotating ring behind the icon */}
      <motion.svg
        width="40"
        height="40"
        viewBox="0 0 40 40"
        className="absolute inset-0"
        animate={{ rotate: 360 }}
        transition={{ duration: 20, ease: 'linear', repeat: Infinity }}
      >
        <circle
          cx="20"
          cy="20"
          r="17"
          fill="none"
          strokeWidth="1"
          stroke="currentColor"
          className="text-rose-300 dark:text-rose-700"
          strokeDasharray="4 8"
        />
      </motion.svg>
      {/* Inner pulse */}
      <motion.div
        animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.2, 0.5] }}
        transition={{ duration: 2, ease: 'easeInOut', repeat: Infinity }}
        className="absolute inset-2 rounded-md bg-rose-200/30 dark:bg-rose-800/20"
      />
      <BookOpenCheck className="h-5 w-5 text-rose-500 dark:text-rose-400 relative z-10" />
    </motion.div>
  )
}

/* ─── Dynamic stats bar with real-time updates ─── */
function DynamicStatsBar() {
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
    const id = setInterval(load, 10000)
    return () => clearInterval(id)
  }, [])

  if (!stats || stats.totalDownloads === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="flex items-center gap-2 text-[11px] text-muted-foreground"
      >
        <Activity className="h-3 w-3 animate-pulse" />
        <span>No downloads yet — start your first grab!</span>
      </motion.div>
    )
  }

  return (
    <motion.div
      variants={scaleIn}
      initial="hidden"
      animate="visible"
      className="flex items-center gap-2"
    >
      {/* Animated progress-style bar */}
      <div className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-rose-50/60 via-pink-50/40 to-fuchsia-50/30 dark:from-rose-950/30 dark:via-pink-950/20 dark:to-fuchsia-950/10 ring-1 ring-rose-200/30 dark:ring-rose-800/20 px-2 py-1">
        <Activity className="h-3 w-3 text-rose-500 dark:text-rose-400 animate-pulse" />
        <span className="text-[10px] uppercase tracking-wide font-bold text-rose-600 dark:text-rose-400">Stats</span>
      </div>
      <span className="flex items-center gap-1 rounded-md bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 font-semibold text-rose-600 dark:text-rose-400 text-[11px] ring-1 ring-rose-200/30 dark:ring-rose-800/20">
        <HardDriveDownload className="h-3 w-3" />
        {stats.totalDownloads} downloads
      </span>
      <span className="flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400 text-[11px] ring-1 ring-emerald-200/30 dark:ring-emerald-800/20">
        <FileText className="h-3 w-3" />
        {stats.totalPages.toLocaleString()} pages
      </span>
      <span className="flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 font-semibold text-amber-600 dark:text-amber-400 text-[11px] ring-1 ring-amber-200/30 dark:ring-amber-800/20">
        <Timer className="h-3 w-3" />
        {formatBytes(stats.totalSize)}
      </span>
    </motion.div>
  )
}

/* ─── Back to top button ─── */
function BackToTopButton() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    function onScroll() {
      setVisible(window.scrollY > 200)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          initial={{ opacity: 0, y: 10, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.8 }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 z-50 grid h-9 w-9 place-items-center rounded-full bg-rose-600 dark:bg-rose-500 text-white shadow-lg hover:bg-rose-700 dark:hover:bg-rose-600 transition-colors ring-2 ring-rose-200 dark:ring-rose-800/40"
          aria-label="Scroll to top"
        >
          <ArrowUp className="h-4 w-4" />
        </motion.button>
      )}
    </AnimatePresence>
  )
}

/* ─── Tech badge with hover effect ─── */
function TechBadge({ icon, label, colorClass }: { icon: React.ElementType; label: string; colorClass: string }) {
  const Icon = icon
  return (
    <motion.span
      whileHover={{ y: -2, scale: 1.05, transition: { duration: 0.15 } }}
      className="inline-flex items-center gap-1.5 rounded-md bg-muted/40 ring-1 ring-border/30 px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 hover:ring-border/50 transition-all cursor-default"
    >
      <Icon className={`h-3 w-3 ${colorClass}`} />
      {label}
    </motion.span>
  )
}

export function Footer() {
  const [shortcutsOpen, setShortcutsOpen] = useState(false)

  return (
    <>
      <BackToTopButton />
      <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <footer className="mt-auto border-t border-border/40 bg-gradient-to-b from-card/60 to-card/40">
        {/* Gradient divider between sections */}
        <div className="h-px bg-gradient-to-r from-transparent via-rose-200/40 dark:via-rose-800/20 to-transparent" />

        {/* Main footer content */}
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
          {/* Left: Logo + brand + version */}
          <div className="flex items-center gap-3">
            <AnimatedLogo />
            <div className="flex items-center gap-2">
              <span className="font-bold text-foreground text-sm">
                Manga<span className="text-rose-600 dark:text-rose-400">Grabber</span>
              </span>
              <Badge variant="outline" className="text-[10px] h-5 px-1.5 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-bold">
                v2.0
              </Badge>
            </div>
          </div>

          {/* Center: Dynamic stats bar */}
          <DynamicStatsBar />

          {/* Right: Tech badges + links */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
            <TechBadge icon={ShieldCheck} label="Personal use · respect ToS" colorClass="text-emerald-500 dark:text-emerald-400" />
            <TechBadge icon={Search} label="MangaDex search" colorClass="text-violet-500 dark:text-violet-400" />
            <TechBadge icon={Cpu} label="Puppeteer CF bypass" colorClass="text-amber-500 dark:text-amber-400" />
            <TechBadge icon={Code2} label="Next.js + Socket.io + Prisma" colorClass="" />
            <TechBadge icon={Zap} label="Hybrid downloader" colorClass="text-rose-500 dark:text-rose-400" />

            <span className="inline-flex items-center gap-1 text-[11px]">
              Built with <Heart className="h-3 w-3 fill-rose-500 text-rose-500 dark:fill-rose-400 dark:text-rose-400" /> &amp; TypeScript
            </span>

            {/* Quick links with icons */}
            <div className="flex items-center gap-1.5 border-l border-border/40 pl-3">
              <motion.a
                whileHover={{ y: -2, transition: { duration: 0.15 } }}
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="grid h-6 w-6 place-items-center rounded-md bg-muted/40 ring-1 ring-border/30 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all"
                title="Source"
              >
                <Github className="h-3 w-3" />
              </motion.a>
              <motion.button
                whileHover={{ y: -2, transition: { duration: 0.15 } }}
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="grid h-6 w-6 place-items-center rounded-md bg-muted/40 ring-1 ring-border/30 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all"
                title="Back to top"
              >
                <ArrowUp className="h-3 w-3" />
              </motion.button>
              <motion.button
                whileHover={{ y: -2, transition: { duration: 0.15 } }}
                onClick={() => setShortcutsOpen(true)}
                className="grid h-6 w-6 place-items-center rounded-md bg-muted/40 ring-1 ring-border/30 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all"
                title="Keyboard shortcuts"
              >
                <Keyboard className="h-3 w-3" />
              </motion.button>
            </div>
          </div>
        </div>

        {/* Bottom bar: shortcuts reference + powered-by */}
        <div className="h-px bg-gradient-to-r from-transparent via-border/30 to-transparent" />
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2 text-[10px] text-muted-foreground/60 sm:px-6">
          <div className="flex items-center gap-3">
            <Keyboard className="h-3 w-3" />
            <span>
              Shortcuts: <kbd className="rounded bg-muted/60 px-1 py-0.5 font-mono text-[9px] ring-1 ring-border/20">Ctrl+V</kbd> paste · <kbd className="rounded bg-muted/60 px-1 py-0.5 font-mono text-[9px] ring-1 ring-border/20">Ctrl+A</kbd> select all · <kbd className="rounded bg-muted/60 px-1 py-0.5 font-mono text-[9px] ring-1 ring-border/20">Ctrl+D</kbd> deselect
            </span>
          </div>
          <span className="flex items-center gap-1">
            Powered by Next.js 16 · TypeScript · Tailwind CSS
          </span>
        </div>
      </footer>
    </>
  )
}
