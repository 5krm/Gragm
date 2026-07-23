'use client'

import { useState, useEffect } from 'react'
import { Megaphone, X } from 'lucide-react'
import { useSiteConfig } from '@/lib/admin/use-site-config'

/**
 * Dismissible announcement banner shown at the top of every page.
 * Visibility is controlled by the admin (announcementActive flag) and
 * remembered per-browser via localStorage so users don't see it twice.
 */
export function AnnouncementBanner() {
  const config = useSiteConfig((s) => s.config)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (!config?.announcement) return
    const key = `mg-announcement-dismissed-${config.announcement.slice(0, 40)}`
    // Reading localStorage is a one-time external-state sync — legitimate
    // setState-in-effect use case the linter can't auto-detect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDismissed(localStorage.getItem(key) === '1')
  }, [config?.announcement])

  if (!config?.announcementActive || !config.announcement || dismissed) return null

  const dismiss = () => {
    const key = `mg-announcement-dismissed-${config.announcement.slice(0, 40)}`
    localStorage.setItem(key, '1')
    setDismissed(true)
  }

  return (
    <div className="relative border-b border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:border-amber-900 dark:from-amber-950/40 dark:to-orange-950/40 dark:text-amber-200">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 pr-6">
        <Megaphone className="h-3.5 w-3.5 shrink-0" />
        <span className="line-clamp-2" dangerouslySetInnerHTML={{ __html: config.announcement }} />
      </div>
      <button
        onClick={dismiss}
        className="absolute right-2 top-1/2 grid h-5 w-5 -translate-y-1/2 place-items-center rounded text-amber-700 transition-colors hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/40"
        aria-label="Dismiss announcement"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  )
}
