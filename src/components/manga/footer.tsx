'use client'

import { useState, useEffect } from 'react'
import {
  BookOpenCheck,
  HardDriveDownload,
  FileText,
  Timer,
  ArrowUp,
  Github,
  Keyboard,
  Activity,
} from 'lucide-react'
import { formatBytes } from '@/lib/format'
import { KeyboardShortcutsDialog } from '@/components/manga/keyboard-shortcuts-dialog'
import { useSiteConfig } from '@/lib/admin/use-site-config'
import { AdSlot } from '@/components/site/ad-slot'
import { useI18n } from '@/lib/i18n'

interface FooterStats {
  totalDownloads: number
  totalPages: number
  totalSize: number
}

/* ─── Static, clean logo ─── */
function FooterLogo() {
  return (
    <div className="grid h-8 w-8 place-items-center rounded-md bg-muted">
      <BookOpenCheck className="h-4 w-4 text-foreground" />
    </div>
  )
}

/* ─── Compact stats row (solid colors, no gradients) ─── */
function StatsRow() {
  const { t } = useI18n()
  const [stats, setStats] = useState<FooterStats | null>(null)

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
    const id = setInterval(load, 30000)
    return () => { cancelled = true; clearInterval(id) }
  }, [])

  if (!stats || stats.totalDownloads === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Activity className="h-3 w-3" />
        {t('footer.noDownloads')}
      </span>
    )
  }

  return (
    <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <HardDriveDownload className="h-3 w-3" />
        <span className="font-medium text-foreground tabular-nums">{stats.totalDownloads}</span>
        {t('common.files')}
      </span>
      <span className="inline-flex items-center gap-1">
        <FileText className="h-3 w-3" />
        <span className="font-medium text-foreground tabular-nums">{stats.totalPages.toLocaleString()}</span>
        {t('common.pages')}
      </span>
      <span className="inline-flex items-center gap-1">
        <Timer className="h-3 w-3" />
        <span className="font-medium text-foreground tabular-nums">{formatBytes(stats.totalSize)}</span>
      </span>
    </div>
  )
}

export function Footer() {
  const { t } = useI18n()
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const siteConfig = useSiteConfig((s) => s.config)
  const siteName = siteConfig?.siteName || 'MangaGrabber'
  const copyright = siteConfig?.footerCopyright || ''
  const footerHtml = siteConfig?.footerHtml || ''

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <>
      <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <AdSlot placement="footer" />
      <footer className="mt-auto border-t border-border bg-card">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          {/* Top row: brand + stats */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <FooterLogo />
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">
                  {siteName}
                </span>
                <span className="rounded border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  v2.0
                </span>
              </div>
            </div>

            <StatsRow />
          </div>

          {/* Bottom row: shortcuts hint + links + back-to-top */}
          <div className="mt-3 flex flex-col gap-3 border-t border-border/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Keyboard className="h-3 w-3" />
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[9px]">Ctrl+Enter</kbd>
                {t('footer.shortcut.parse')}
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[9px]">Ctrl+D</kbd>
                {t('footer.shortcut.download')}
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[9px]">Ctrl+Shift+L</kbd>
                {t('footer.shortcut.theme')}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShortcutsOpen(true)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                title={t('footer.shortcuts')}
              >
                <Keyboard className="h-3 w-3" />
                {t('footer.shortcuts')}
              </button>
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                title={t('footer.source')}
              >
                <Github className="h-3.5 w-3.5" />
              </a>
              <button
                onClick={scrollToTop}
                className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                title={t('footer.backToTop')}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Custom admin footer HTML */}
          {footerHtml && (
            <div
              className="admin-footer-html"
              dangerouslySetInnerHTML={{ __html: footerHtml }}
            />
          )}

          {/* Copyright line */}
          <p className="mt-3 text-center text-[10px] text-muted-foreground/70 sm:text-start">
            {copyright || t('footer.copyright')}
          </p>
        </div>
      </footer>
    </>
  )
}
