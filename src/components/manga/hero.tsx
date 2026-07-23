'use client'

import { useState, useEffect } from 'react'
import { Zap, ShieldCheck, Layers, Gauge, BookOpen, FileArchive, Globe, HardDriveDownload, FileText, Timer } from 'lucide-react'
import { formatBytes } from '@/lib/format'

const FEATURES = [
  {
    icon: Zap,
    title: 'Parallel fetching',
    desc: 'Up to 200 concurrent image downloads per chapter.',
  },
  {
    icon: ShieldCheck,
    title: 'Cloudflare-aware',
    desc: 'Detects JS-preloaded arrays and reading containers.',
  },
  {
    icon: Layers,
    title: 'Batch chapters',
    desc: 'Pick a range or specific chapters; live progress.',
  },
  {
    icon: Gauge,
    title: 'Quality controls',
    desc: 'Tune JPEG quality, concurrency, and output format.',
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
  return (
    <section className="rounded-xl border border-border bg-card p-6 sm:p-8">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Hybrid Downloader
        </span>
        <span className="text-border">·</span>
        <span>v2.0</span>
      </div>

      <h2 className="mt-3 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
        Paste a manga URL. Grab chapters as PDF.
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Parse a series page, pick chapters, and download as PDF, CBZ, or ZIP.
        Search MangaDex by title or browse 5 extension repos for sources.
      </p>

      <StatsCounter />

      {/* Format row */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Export:</span>
        {SUPPORTED_FORMATS.map((f) => (
          <span
            key={f.label}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-xs font-medium"
          >
            <f.icon className="h-3 w-3 text-muted-foreground" />
            {f.label}
          </span>
        ))}
      </div>

      {/* Feature grid */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <div
            key={f.title}
            className="rounded-lg border border-border bg-background p-3 transition-colors hover:border-foreground/20"
          >
            <div className="flex items-center gap-2">
              <div className="grid h-7 w-7 place-items-center rounded-md bg-muted">
                <f.icon className="h-3.5 w-3.5 text-foreground" />
              </div>
              <h3 className="text-xs font-semibold text-foreground">{f.title}</h3>
            </div>
            <p className="mt-1.5 text-xs leading-snug text-muted-foreground">{f.desc}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
