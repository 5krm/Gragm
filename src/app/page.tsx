'use client'

import { Header } from '@/components/manga/header'
import { Hero } from '@/components/manga/hero'
import { ParseCard } from '@/components/manga/parse-card'
import { ChapterSelector } from '@/components/manga/chapter-selector'
import { ProgressPanel } from '@/components/manga/progress-panel'
import { HistoryPanel } from '@/components/manga/history-panel'
import { DownloadsPanel } from '@/components/manga/downloads-panel'
import { Footer } from '@/components/manga/footer'
import { useSession } from '@/lib/session'
import { motion } from 'framer-motion'
import { staggerContainer, fadeUp } from '@/lib/motion'

export default function HomePage() {
  const manga = useSession((s) => s.manga)

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-rose-50/40 via-background to-background dark:from-background dark:via-background dark:to-background">
      <Header />

      <motion.main
        variants={staggerContainer(0.1, 0.05)}
        initial="hidden"
        animate="visible"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6"
      >
        <motion.div variants={fadeUp}>
          <Hero />
        </motion.div>

        <motion.div variants={fadeUp} className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: URL + settings + history */}
          <div className="space-y-6 lg:col-span-4">
            <ParseCard />
            <HistoryPanel />
          </div>

          {/* Center column: chapters + progress */}
          <div className="space-y-6 lg:col-span-5">
            {manga ? <ChapterSelector /> : <EmptyChapterCard />}
            <ProgressPanel />
          </div>

          {/* Right column: library */}
          <div className="lg:col-span-3">
            <DownloadsPanel />
          </div>
        </motion.div>
      </motion.main>

      <Footer />
    </div>
  )
}

function EmptyChapterCard() {
  return (
    <div className="rounded-2xl border border-dashed border-border/60 bg-card/60 p-10 text-center">
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-500 dark:bg-rose-950/50 dark:text-rose-400">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      </div>
      <h3 className="text-sm font-bold text-foreground">No manga loaded yet</h3>
      <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
        Paste a manga series URL on the left and hit <span className="font-semibold">Parse</span> to
        load its chapters here.
      </p>
    </div>
  )
}
