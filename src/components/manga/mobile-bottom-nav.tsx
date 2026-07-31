'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link2, BookOpen, Library, Activity } from 'lucide-react'
import { useI18n } from '@/lib/i18n'

export type MobileTab = 'parse' | 'chapters' | 'library'

interface Props {
  active: MobileTab
  onChange: (tab: MobileTab) => void
  /** Badge counts for each tab */
  chaptersCount?: number
  libraryCount?: number
  downloading?: boolean
}

/**
 * Sticky bottom navigation bar for mobile.
 *
 * Only visible on screens < lg. Three tabs: Parse (URL + history),
 * Chapters (chapter list + progress), Library (downloads). Uses safe-area
 * insets so it doesn't get covered by the iOS home indicator.
 */
export function MobileBottomNav({ active, onChange, chaptersCount, libraryCount, downloading }: Props) {
  const { t } = useI18n()
  const tabs: Array<{
    id: MobileTab
    label: string
    icon: typeof Link2
    badge?: number
    accent: string
    pulse?: boolean
  }> = [
    {
      id: 'parse',
      label: t('mobile.parse'),
      icon: Link2,
      accent: 'rose',
    },
    {
      id: 'chapters',
      label: t('mobile.chapters'),
      icon: BookOpen,
      badge: chaptersCount,
      accent: 'violet',
      pulse: downloading,
    },
    {
      id: 'library',
      label: t('mobile.library'),
      icon: Library,
      badge: libraryCount,
      accent: 'emerald',
    },
  ]

  return (
    <AnimatePresence>
      <motion.nav
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 80, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        className="fixed inset-x-0 bottom-0 z-40 lg:hidden"
        style={{
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
        aria-label="Mobile navigation"
      >
        <div className="relative border-t border-border/60 bg-card/95 backdrop-blur-xl shadow-[0_-4px_24px_rgba(0,0,0,0.08)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.4)]">
          {/* Top accent line */}
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-rose-400/40 to-transparent" />
          <div className="grid grid-cols-3 gap-1 px-2 py-1.5">
            {tabs.map((tab) => {
              const isActive = active === tab.id
              const Icon = tab.icon
              const accentColors: Record<string, { active: string; idle: string; ring: string }> = {
                rose: {
                  active: 'text-rose-600 dark:text-rose-400',
                  idle: 'text-muted-foreground',
                  ring: 'from-rose-500 to-pink-500',
                },
                violet: {
                  active: 'text-violet-600 dark:text-violet-400',
                  idle: 'text-muted-foreground',
                  ring: 'from-violet-500 to-purple-500',
                },
                emerald: {
                  active: 'text-emerald-600 dark:text-emerald-400',
                  idle: 'text-muted-foreground',
                  ring: 'from-emerald-500 to-teal-500',
                },
              }
              const colors = accentColors[tab.accent]
              return (
                <button
                  key={tab.id}
                  onClick={() => onChange(tab.id)}
                  className={`tab-bounce relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 transition-colors ${
                    isActive ? colors.active : colors.idle
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={tab.label}
                >
                  {/* Active background pill (behind icon) */}
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      className="nav-active-pill absolute top-1 h-8 w-12"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      style={{ zIndex: 0 }}
                    />
                  )}
                  {/* Active indicator pill (top accent line) */}
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-active"
                      className={`absolute -top-0.5 h-1 w-10 rounded-full bg-gradient-to-r ${colors.ring}`}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      style={{ zIndex: 2 }}
                    />
                  )}
                  <div className="relative" style={{ zIndex: 1 }}>
                    <Icon
                      className={`h-5 w-5 transition-transform ${isActive ? 'scale-110' : ''}`}
                      strokeWidth={isActive ? 2.5 : 2}
                    />
                    {/* Badge — positioned to not overlap the icon */}
                    {!!tab.badge && tab.badge > 0 && (
                      <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white shadow-sm ring-2 ring-card">
                        {tab.badge > 99 ? '99+' : tab.badge}
                      </span>
                    )}
                    {/* Pulsing dot for active download */}
                    {tab.pulse && (
                      <span className="absolute -right-1.5 -top-1 grid h-2.5 w-2.5 place-items-center">
                        <span className="absolute h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                        <span className="h-2 w-2 rounded-full bg-amber-500" />
                      </span>
                    )}
                  </div>
                  <span className={`relative text-[10px] font-semibold ${isActive ? '' : 'opacity-80'}`} style={{ zIndex: 1 }}>
                    {tab.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </motion.nav>
    </AnimatePresence>
  )
}

/**
 * Hook that manages mobile tab state. On screens >= lg, returns null
 * (no tab switching needed — all columns visible). Below lg, returns the
 * active tab so the page can hide inactive columns.
 */
export function useMobileTab() {
  const [tab, setTab] = useState<MobileTab>('parse')

  // Reset to 'parse' tab when screen size crosses the lg breakpoint upward
  // (so when user resizes back to desktop, state is clean).
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const handler = (e: MediaQueryListEvent) => {
      if (e.matches) {
        // On desktop, the tab state doesn't matter — but reset to avoid
        // any stale state if user switches back to mobile.
        setTab('parse')
      }
    }
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  return [tab, setTab] as const
}
