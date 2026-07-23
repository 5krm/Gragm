'use client'

import { useState, useEffect } from 'react'
import { Search, Languages, ListChecks, Download, BookOpen, FileArchive, Globe, HardDriveDownload, FileText, Timer, Zap, ShieldCheck } from 'lucide-react'
import { formatBytes } from '@/lib/format'
import { useSiteConfig } from '@/lib/admin/use-site-config'

const STEPS = [
  {
    icon: Languages,
    title: 'Pick a language',
    desc: 'Arabic, English, or 6 others.',
  },
  {
    icon: Search,
    title: 'Search once',
    desc: 'We check every working site for you.',
  },
  {
    icon: ListChecks,
    title: 'Select chapters',
    desc: 'All, first 10, latest 10, or a range.',
  },
  {
    icon: Download,
    title: 'Download',
    desc: 'Get PDF, CBZ, or ZIP instantly.',
  },
]

const SUPPORTED_FORMATS = [
  { icon: BookOpen, label: 'PDF' },
  { icon: FileArchive, label: 'CBZ' },
  { icon: Globe, label: 'ZIP' },
]

function StatsCounter() {
  const [stats, setStats] = useState<{ totalDownloads: number; totalPages: number; totalSize: number } | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch('/api/downloads/stats')
        if (res.ok && !cancelled) {
          setStats(await res.json())
        }
      } catch {
        // non-critical
      }
    }
    load()
    const id = setInterval(load, 60000)
    return () => { cancelled = true; clearInterval(id) }
  }, [])

  if (!stats || stats.totalDownloads === 0) return null

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
      <span className="text-muted-foreground">Library:</span>
      <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 font-medium">
        <HardDriveDownload className="h-3 w-3 text-muted-foreground" />
        {stats.totalDownloads} files
      </span>
      <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 font-medium">
        <FileText className="h-3 w-3 text-muted-foreground" />
        {stats.totalPages.toLocaleString()} pages
      </span>
      <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 font-medium">
        <Timer className="h-3 w-3 text-muted-foreground" />
        {formatBytes(stats.totalSize)}
      </span>
    </div>
  )
}

export function Hero() {
  const siteConfig = useSiteConfig((s) => s.config)
  const heroTitle = siteConfig?.heroTitle || 'Search. Pick chapters. Download.'
  const heroSubtitle =
    siteConfig?.heroSubtitle ||
    'No more pasting URLs or guessing which site works. Choose a language, type a title, and we\u2019ll search every healthy manga source automatically.'
  const heroActive = siteConfig?.heroActive !== false

  if (!heroActive) return null

  return (
    <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-emerald-700 dark:text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Auto site-picker
        </span>
        <span className="text-border">·</span>
        <span>Search once — we find a working site for you</span>
      </div>

      <h2 className="mt-2 text-lg font-bold tracking-tight text-foreground sm:text-xl">
        {heroTitle}
      </h2>
      <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
        {heroSubtitle}
      </p>

      <StatsCounter />

      {/* 4-step flow */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <div
            key={s.title}
            className="relative rounded-lg border border-border bg-background p-3 transition-colors hover:border-rose-300/50 dark:hover:border-rose-700/40"
          >
            <div className="flex items-center gap-2">
              <div className="grid h-7 w-7 place-items-center rounded-md bg-gradient-to-br from-rose-500 to-pink-500 dark:from-rose-600 dark:to-pink-600 text-white">
                <s.icon className="h-3.5 w-3.5" />
              </div>
              <span className="text-[10px] font-bold text-rose-500 dark:text-rose-400">STEP {i + 1}</span>
            </div>
            <h3 className="mt-1.5 text-xs font-semibold text-foreground">{s.title}</h3>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{s.desc}</p>
          </div>
        ))}
      </div>

      {/* Format row */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Zap className="h-3 w-3" />
          Export as:
        </span>
        {SUPPORTED_FORMATS.map((f) => (
          <span
            key={f.label}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-xs font-medium"
          >
            <f.icon className="h-3 w-3 text-muted-foreground" />
            {f.label}
          </span>
        ))}
        <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-muted-foreground">
          <ShieldCheck className="h-3 w-3 text-emerald-500" />
          Cloudflare-aware
        </span>
      </div>
    </section>
  )
}
