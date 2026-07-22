'use client'

import { Zap, ShieldCheck, Layers, Gauge } from 'lucide-react'

const FEATURES = [
  {
    icon: Zap,
    title: 'Parallel image fetching',
    desc: 'Up to 200 concurrent downloads per chapter with smart filtering.',
    color: 'text-rose-600 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/50',
  },
  {
    icon: ShieldCheck,
    title: 'Cloudflare-aware parser',
    desc: 'Detects JS-preloaded image arrays and standard reading containers.',
    color: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/50',
  },
  {
    icon: Layers,
    title: 'Batch chapter queues',
    desc: 'Pick a range or specific chapters; track each one in real time.',
    color: 'text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/50',
  },
  {
    icon: Gauge,
    title: 'Quality + speed controls',
    desc: 'Tune JPEG quality and concurrency to match the source site.',
    color: 'text-violet-600 bg-violet-50 dark:text-violet-400 dark:bg-violet-950/50',
  },
]

export function Hero() {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-border/50 bg-gradient-to-br from-rose-50 via-background to-pink-50 shadow-sm dark:from-background dark:via-card dark:to-card">
      {/* Decorative blurs — adapt to dark mode */}
      <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-rose-200/40 blur-3xl dark:bg-rose-500/10" />
      <div className="absolute -bottom-20 left-1/3 h-40 w-40 rounded-full bg-pink-200/40 blur-3xl dark:bg-pink-500/10" />

      <div className="relative p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1 text-[11px] font-bold text-rose-600 ring-1 ring-rose-200 dark:text-rose-400 dark:ring-rose-800">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500 dark:bg-rose-400" />
          Hybrid Fast Downloader
        </span>
        <h2 className="mt-3 text-2xl font-black tracking-tight text-foreground sm:text-3xl">
          Paste a manga URL.{' '}
          <span className="bg-gradient-to-r from-rose-600 to-pink-600 bg-clip-text text-transparent dark:from-rose-400 dark:to-pink-400">
            Grab chapters as PDF.
          </span>
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          A clean web UI for your hybrid downloader — parse the series page, pick chapters, and
          watch live progress as pages are fetched, filtered and packed into downloadable PDFs.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="group rounded-xl border border-border/40 bg-card/70 p-3 backdrop-blur transition-all hover:border-border hover:bg-card hover:shadow-sm"
            >
              <div className={`grid h-8 w-8 place-items-center rounded-lg ${f.color} transition-transform group-hover:scale-110`}>
                <f.icon className="h-4 w-4" />
              </div>
              <h3 className="mt-2 text-xs font-bold text-foreground">{f.title}</h3>
              <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
