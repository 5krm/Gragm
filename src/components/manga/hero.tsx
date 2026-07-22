'use client'

import { useState, useEffect, useCallback, useReducer } from 'react'
import { Zap, ShieldCheck, Layers, Gauge, BookOpen, Globe, FileArchive, Cpu, Search, Sparkles, Book, ScrollText, Paintbrush, HardDriveDownload, FileText, Timer, Activity } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { fadeUp, staggerContainer, scaleIn, EASE_OUT } from '@/lib/motion'
import { Badge } from '@/components/ui/badge'
import { formatBytes } from '@/lib/format'

const FEATURES = [
  {
    icon: Zap,
    title: 'Parallel image fetching',
    desc: 'Up to 200 concurrent downloads per chapter with smart filtering.',
    color: 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/50',
    accent: 'from-rose-500/20 to-rose-500/0',
    emoji: '⚡',
  },
  {
    icon: ShieldCheck,
    title: 'Cloudflare-aware parser',
    desc: 'Detects JS-preloaded image arrays and standard reading containers.',
    color: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/50',
    accent: 'from-emerald-500/20 to-emerald-500/0',
    emoji: '🛡️',
  },
  {
    icon: Layers,
    title: 'Batch chapter queues',
    desc: 'Pick a range or specific chapters; track each one in real time.',
    color: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/50',
    accent: 'from-amber-500/20 to-amber-500/0',
    emoji: '📚',
  },
  {
    icon: Gauge,
    title: 'Quality + speed controls',
    desc: 'Tune JPEG quality, concurrency, and output format to match the source.',
    color: 'text-violet-600 bg-violet-50 dark:text-violet-400 dark:bg-violet-950/50',
    accent: 'from-violet-500/20 to-violet-500/0',
    emoji: '⚙️',
  },
]

const SUPPORTED_FORMATS = [
  { icon: BookOpen, label: 'PDF', desc: 'Portable document' },
  { icon: FileArchive, label: 'CBZ', desc: 'Comic book archive' },
  { icon: Globe, label: 'ZIP', desc: 'Standard archive' },
]

/* ─── Typing effect heading ─── */
const HEADING_CYCLES = [
  'Paste a manga URL.',
  'Drop any series link.',
  'Enter a chapter URL.',
  'Paste a MangaDex URL.',
]

interface TypingState {
  cycleIdx: number
  text: string
  phase: 'typing' | 'pausing' | 'deleting' | 'resetting'
}

function typingReducer(state: TypingState, action: { type: string; payload?: Partial<TypingState> }): TypingState {
  switch (action.type) {
    case 'TICK_TYPING': {
      const fullText = HEADING_CYCLES[state.cycleIdx]
      if (state.text.length < fullText.length) {
        return { ...state, text: fullText.slice(0, state.text.length + 1) }
      }
      return { ...state, phase: 'pausing' }
    }
    case 'START_DELETING':
      return { ...state, phase: 'deleting' }
    case 'TICK_DELETING': {
      if (state.text.length > 0) {
        return { ...state, text: state.text.slice(0, -1) }
      }
      return { ...state, phase: 'resetting' }
    }
    case 'RESET_CYCLE': {
      const nextIdx = (state.cycleIdx + 1) % HEADING_CYCLES.length
      return { cycleIdx: nextIdx, text: '', phase: 'typing' }
    }
    default:
      return state
  }
}

function TypingHeading() {
  const [state, dispatch] = useReducer(typingReducer, {
    cycleIdx: 0,
    text: '',
    phase: 'typing',
  })

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>
    switch (state.phase) {
      case 'typing':
        timeout = setTimeout(() => dispatch({ type: 'TICK_TYPING' }), 55)
        break
      case 'pausing':
        timeout = setTimeout(() => dispatch({ type: 'START_DELETING' }), 2200)
        break
      case 'deleting':
        timeout = setTimeout(() => dispatch({ type: 'TICK_DELETING' }), 35)
        break
      case 'resetting':
        // Immediate transition — dispatch synchronously outside the effect body
        // Using setTimeout(0) to avoid calling setState within effect
        timeout = setTimeout(() => dispatch({ type: 'RESET_CYCLE' }), 0)
        break
    }
    return () => clearTimeout(timeout)
  }, [state.phase, state.text, state.cycleIdx])

  return (
    <span className="inline-block min-w-[1ch]">
      {state.text}
      <motion.span
        animate={{ opacity: [1, 0] }}
        transition={{ duration: 0.5, repeat: Infinity, repeatType: 'reverse', ease: 'steps(2)' }}
        className="inline-block w-[2px] h-[0.85em] ml-0.5 bg-rose-600 dark:bg-rose-400 align-middle rounded-full"
      />
    </span>
  )
}

/* ─── Recently downloaded stats counter ─── */
function StatsCounter() {
  const [stats, setStats] = useState<{ totalDownloads: number; totalPages: number; totalSize: number } | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/downloads/stats')
        if (res.ok) {
          const data = await res.json()
          setStats(data)
        }
      } catch {
        // non-critical
      }
    }
    load()
    const id = setInterval(load, 30000)
    return () => clearInterval(id)
  }, [])

  if (!stats || stats.totalDownloads === 0) return null

  return (
    <motion.div
      variants={scaleIn}
      initial="hidden"
      animate="visible"
      className="mt-3 flex items-center gap-2"
    >
      <Activity className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
      <span className="text-[11px] text-muted-foreground">Recently downloaded:</span>
      <span className="flex items-center gap-1 rounded-md bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 font-semibold text-rose-600 dark:text-rose-400 text-[11px]">
        <HardDriveDownload className="h-3 w-3" />
        {stats.totalDownloads}
      </span>
      <span className="flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400 text-[11px]">
        <FileText className="h-3 w-3" />
        {stats.totalPages.toLocaleString()} pages
      </span>
      <span className="flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 font-semibold text-amber-600 dark:text-amber-400 text-[11px]">
        <Timer className="h-3 w-3" />
        {formatBytes(stats.totalSize)}
      </span>
    </motion.div>
  )
}

/* ─── Noise texture overlay ─── */
function NoiseOverlay() {
  return (
    <div
      className="absolute inset-0 opacity-[0.03] dark:opacity-[0.04] pointer-events-none mix-blend-overlay"
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
        backgroundRepeat: 'repeat',
        backgroundSize: '128px 128px',
      }}
    />
  )
}

export function Hero() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="gradient-border relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-rose-50 via-pink-25 to-fuchsia-50 shadow-sm dark:from-background dark:via-card dark:to-card"
    >
      {/* Animated grid background */}
      <div className="absolute inset-0 grid-bg opacity-60" />
      {/* Noise texture overlay */}
      <NoiseOverlay />
      {/* Decorative blurs — more dramatic */}
      <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-rose-300/30 blur-3xl dark:bg-rose-500/15" />
      <div className="absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-pink-300/30 blur-3xl dark:bg-pink-500/12" />
      <div className="absolute -left-16 top-1/3 h-48 w-48 rounded-full bg-violet-200/25 blur-3xl dark:bg-violet-500/8" />
      <div className="absolute right-1/3 bottom-1/4 h-32 w-32 rounded-full bg-fuchsia-200/20 blur-2xl dark:bg-fuchsia-500/6" />

      {/* Floating decorative particles — manga-themed */}
      <motion.div
        animate={{ y: [0, -14, 0], rotate: [0, 12, 0] }}
        transition={{ duration: 5, ease: 'easeInOut', repeat: Infinity }}
        className="absolute right-14 top-8 grid h-8 w-8 place-items-center rounded-lg bg-violet-100/50 dark:bg-violet-950/30 text-violet-500 dark:text-violet-400 shadow-sm"
      >
        <Search className="h-4 w-4" />
      </motion.div>
      <motion.div
        animate={{ y: [0, 10, 0], x: [0, 8, 0] }}
        transition={{ duration: 4, ease: 'easeInOut', repeat: Infinity }}
        className="absolute left-8 bottom-8 grid h-7 w-7 place-items-center rounded-full bg-emerald-100/50 dark:bg-emerald-950/30 text-emerald-500 dark:text-emerald-400 shadow-sm"
      >
        <Sparkles className="h-3.5 w-3.5" />
      </motion.div>
      <motion.div
        animate={{ y: [0, -10, 0], rotate: [0, -8, 0] }}
        transition={{ duration: 6, ease: 'easeInOut', repeat: Infinity }}
        className="absolute left-1/4 top-12 grid h-6 w-6 place-items-center rounded-md bg-rose-100/40 dark:bg-rose-950/20 text-rose-500 dark:text-rose-400 shadow-sm"
      >
        <Book className="h-3 w-3" />
      </motion.div>
      <motion.div
        animate={{ y: [0, 12, 0], x: [0, -6, 0] }}
        transition={{ duration: 5.5, ease: 'easeInOut', repeat: Infinity }}
        className="absolute right-1/4 bottom-12 grid h-6 w-6 place-items-center rounded-lg bg-amber-100/40 dark:bg-amber-950/20 text-amber-500 dark:text-amber-400 shadow-sm"
      >
        <ScrollText className="h-3 w-3" />
      </motion.div>
      <motion.div
        animate={{ y: [0, -8, 0], rotate: [0, 15, 0] }}
        transition={{ duration: 7, ease: 'easeInOut', repeat: Infinity }}
        className="absolute right-8 top-1/3 grid h-5 w-5 place-items-center rounded-full bg-pink-100/40 dark:bg-pink-950/20 text-pink-500 dark:text-pink-400 shadow-sm"
      >
        <Paintbrush className="h-2.5 w-2.5" />
      </motion.div>

      <div className="relative p-6 sm:p-8">
        {/* Version badge + powered-by micro-badge */}
        <div className="flex items-center gap-2 mb-2">
          <motion.span
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1 text-[11px] font-bold text-rose-600 ring-1 ring-rose-200 dark:text-rose-400 dark:ring-rose-800"
          >
            <motion.span
              aria-hidden
              animate={{ scale: [1, 1.25, 1], opacity: [1, 0.6, 1] }}
              transition={{ duration: 1.8, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.4 }}
              className="h-1.5 w-1.5 rounded-full bg-rose-500 dark:bg-rose-400"
            />
            <Cpu className="h-3 w-3" />
            Hybrid Fast Downloader
          </motion.span>
          <Badge variant="outline" className="text-[10px] h-5 px-1.5 border-border/50 font-bold">
            v2.0
          </Badge>
          <span className="inline-flex items-center gap-1 rounded-md bg-muted/40 px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
            Powered by Next.js
          </span>
        </div>

        <motion.h2
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT, delay: 0.05 }}
          className="text-2xl font-black tracking-tight text-foreground sm:text-3xl lg:text-4xl"
        >
          <TypingHeading />{' '}
          <span className="bg-gradient-to-r from-rose-600 via-pink-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-rose-400 dark:via-pink-400 dark:to-fuchsia-400">
            Grab chapters as PDF.
          </span>
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT, delay: 0.1 }}
          className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base"
        >
          A clean web UI for your hybrid downloader — parse the series page, search MangaDex by title,
          pick chapters, and watch live progress as pages are fetched, filtered and packed into downloadable files.
        </motion.p>

        {/* Recently downloaded stats counter */}
        <StatsCounter />

        {/* Format pills */}
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_OUT, delay: 0.12 }}
          className="mt-3 flex items-center gap-2"
        >
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Export:</span>
          {SUPPORTED_FORMATS.map((f) => (
            <motion.span
              key={f.label}
              whileHover={{ y: -2, transition: { duration: 0.15 } }}
              className="inline-flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5 text-[11px] font-semibold text-foreground cursor-default"
            >
              <f.icon className="h-3 w-3 text-muted-foreground" />
              {f.label}
              <span className="text-muted-foreground">{f.desc}</span>
            </motion.span>
          ))}
          <motion.span
            whileHover={{ y: -2, transition: { duration: 0.15 } }}
            className="inline-flex items-center gap-1 rounded-md bg-violet-50/50 dark:bg-violet-950/20 px-2 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-400 ring-1 ring-violet-200/50 dark:ring-violet-800/30 cursor-default"
          >
            <Search className="h-3 w-3" />
            MangaDex search
          </motion.span>
        </motion.div>

        <motion.div
          variants={staggerContainer(0.07, 0.12)}
          initial="hidden"
          animate="visible"
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {FEATURES.map((f) => (
            <motion.div
              key={f.title}
              variants={fadeUp}
              whileHover={{ y: -4, transition: { duration: 0.18, ease: EASE_OUT } }}
              className="group relative rounded-xl border border-border/40 bg-card/70 p-3 backdrop-blur-sm transition-all hover:border-border hover:bg-card hover:shadow-md overflow-hidden"
            >
              {/* Hover accent gradient */}
              <div className={`absolute inset-0 bg-gradient-to-br ${f.accent} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
              {/* Emoji reveal on hover */}
              <div className="absolute -bottom-1 -right-1 text-2xl opacity-0 group-hover:opacity-70 transition-all duration-300 group-hover:translate-y-0 translate-y-2 select-none pointer-events-none">
                {f.emoji}
              </div>
              <div className="relative flex items-center gap-2">
                <div className={`grid h-8 w-8 place-items-center rounded-lg ${f.color} transition-transform group-hover:scale-110`}>
                  <f.icon className="h-4 w-4" />
                </div>
                <h3 className="text-xs font-bold text-foreground">{f.title}</h3>
              </div>
              <p className="relative mt-1.5 text-[11px] leading-snug text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </motion.section>
  )
}
