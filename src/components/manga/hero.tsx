'use client'

import { Zap, ShieldCheck, Layers, Gauge, BookOpen, Globe, FileArchive, Cpu, Search, Sparkles } from 'lucide-react'
import { motion } from 'framer-motion'
import { fadeUp, staggerContainer } from '@/lib/motion'

const FEATURES = [
  {
    icon: Zap,
    title: 'Parallel image fetching',
    desc: 'Up to 200 concurrent downloads per chapter with smart filtering.',
    color: 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/50',
    accent: 'from-rose-500/20 to-rose-500/0',
  },
  {
    icon: ShieldCheck,
    title: 'Cloudflare-aware parser',
    desc: 'Detects JS-preloaded image arrays and standard reading containers.',
    color: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/50',
    accent: 'from-emerald-500/20 to-emerald-500/0',
  },
  {
    icon: Layers,
    title: 'Batch chapter queues',
    desc: 'Pick a range or specific chapters; track each one in real time.',
    color: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/50',
    accent: 'from-amber-500/20 to-amber-500/0',
  },
  {
    icon: Gauge,
    title: 'Quality + speed controls',
    desc: 'Tune JPEG quality, concurrency, and output format to match the source.',
    color: 'text-violet-600 bg-violet-50 dark:text-violet-400 dark:bg-violet-950/50',
    accent: 'from-violet-500/20 to-violet-500/0',
  },
]

const SUPPORTED_FORMATS = [
  { icon: BookOpen, label: 'PDF', desc: 'Portable document' },
  { icon: FileArchive, label: 'CBZ', desc: 'Comic book archive' },
  { icon: Globe, label: 'ZIP', desc: 'Standard archive' },
]

export function Hero() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="gradient-border relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-rose-50 via-background to-pink-50 shadow-sm dark:from-background dark:via-card dark:to-card"
    >
      {/* Animated grid background (very subtle) */}
      <div className="absolute inset-0 grid-bg opacity-60" />
      {/* Decorative blurs */}
      <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-rose-200/40 blur-3xl dark:bg-rose-500/10" />
      <div className="absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-pink-200/40 blur-3xl dark:bg-pink-500/10" />
      <div className="absolute -left-12 top-1/2 h-32 w-32 rounded-full bg-violet-200/30 blur-3xl dark:bg-violet-500/8" />

      {/* Floating decorative particles */}
      <motion.div
        animate={{ y: [0, -12, 0], rotate: [0, 10, 0] }}
        transition={{ duration: 5, ease: 'easeInOut', repeat: Infinity }}
        className="absolute right-12 top-8 grid h-8 w-8 place-items-center rounded-lg bg-violet-100/50 dark:bg-violet-950/30 text-violet-500 dark:text-violet-400 shadow-sm"
      >
        <Search className="h-4 w-4" />
      </motion.div>
      <motion.div
        animate={{ y: [0, 8, 0], x: [0, 6, 0] }}
        transition={{ duration: 4, ease: 'easeInOut', repeat: Infinity }}
        className="absolute left-8 bottom-8 grid h-7 w-7 place-items-center rounded-full bg-emerald-100/50 dark:bg-emerald-950/30 text-emerald-500 dark:text-emerald-400 shadow-sm"
      >
        <Sparkles className="h-3.5 w-3.5" />
      </motion.div>

      <div className="relative p-6 sm:p-8">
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
        <motion.h2
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.05 }}
          className="mt-3 text-2xl font-black tracking-tight text-foreground sm:text-3xl lg:text-4xl"
        >
          Paste a manga URL.{' '}
          <span className="bg-gradient-to-r from-rose-600 to-pink-600 bg-clip-text text-transparent dark:from-rose-400 dark:to-pink-400">
            Grab chapters as PDF.
          </span>
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
          className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base"
        >
          A clean web UI for your hybrid downloader — parse the series page, search MangaDex by title,
          pick chapters, and watch live progress as pages are fetched, filtered and packed into downloadable files.
        </motion.p>

        {/* Format pills */}
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1], delay: 0.12 }}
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
              whileHover={{ y: -3, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }}
              className="group rounded-xl border border-border/40 bg-card/70 p-3 backdrop-blur-sm transition-all hover:border-border hover:bg-card hover:shadow-md"
            >
              <div className="flex items-center gap-2">
                <div className={`grid h-8 w-8 place-items-center rounded-lg ${f.color} transition-transform group-hover:scale-110`}>
                  <f.icon className="h-4 w-4" />
                </div>
                <h3 className="text-xs font-bold text-foreground">{f.title}</h3>
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </motion.section>
  )
}
