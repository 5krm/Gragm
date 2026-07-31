'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { BookOpenCheck, Wifi, WifiOff, Sun, Moon, Monitor, Keyboard, Cookie, Boxes } from 'lucide-react'
import { KeyboardShortcutsDialog } from '@/components/manga/keyboard-shortcuts-dialog'
import { useDownloadStore } from '@/lib/store'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { CookieJarPanel } from '@/components/manga/cookie-jar-panel'
import { LanguageSwitcher } from '@/components/manga/language-switcher'
import { useToast } from '@/hooks/use-toast'
import { useSession } from '@/lib/session'
import { getAllSavedBypasses } from '@/lib/cookieJar'
import { useSiteConfig } from '@/lib/admin/use-site-config'
import { useI18n } from '@/lib/i18n'

// Lazy-load the repo browser dialog (it pulls in react-query + ~12KB of UI)
const RepoBrowserDialog = dynamic(
  () => import('@/components/manga/repo-browser-dialog').then((m) => ({ default: m.RepoBrowserDialog })),
  { ssr: false },
)

/** Track the number of saved bypass entries. Re-checks on focus + storage events. */
function useCookieCount() {
  const [count, setCount] = useState(0)
  useEffect(() => {
    const refresh = () => setCount(getAllSavedBypasses().length)
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', refresh)
    // Re-check every 15s — cheap localStorage scan, no network
    const id = setInterval(refresh, 15000)
    return () => {
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', refresh)
      clearInterval(id)
    }
  }, [])
  return count
}

export function Header() {
  const connected = useDownloadStore((s) => s.connected)
  const serviceOk = useDownloadStore((s) => s.serviceOk)
  const serviceHealth = useDownloadStore((s) => s.serviceHealth)
  const connect = useDownloadStore((s) => s.connect)
  const checkHealth = useDownloadStore((s) => s.checkHealth)
  const ensureConnected = useDownloadStore((s) => s.ensureConnected)
  const isDownloading = useDownloadStore((s) => s.isDownloading)
  const { setTheme, theme } = useTheme()
  const [cookieOpen, setCookieOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [repoOpen, setRepoOpen] = useState(false)
  const cookieCount = useCookieCount()
  const { toast } = useToast()
  const siteConfig = useSiteConfig((s) => s.config)
  const { t } = useI18n()
  const siteName = siteConfig?.siteName || 'MangaGrabber'
  const siteTagline = siteConfig?.siteTagline || t('header.tagline')
  const logoUrl = siteConfig?.logoUrl
  const iconUrl = siteConfig?.iconUrl

  useEffect(() => {
    connect()
    // Also run a server-side health check — if the socket fails through the
    // gateway but the service is actually up, the badge can show a more
    // helpful message.
    checkHealth()
    const id = setInterval(() => {
      const s = useDownloadStore.getState().socket
      s?.emit('ping-service')
      // Re-check health periodically when the socket is offline.
      if (!useDownloadStore.getState().connected) {
        checkHealth()
      }
    }, 10000)
    return () => clearInterval(id)
  }, [connect, checkHealth])

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="relative grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground overflow-hidden">
            {iconUrl ? (
              <img src={iconUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <BookOpenCheck className="h-5 w-5" />
            )}
            {isDownloading && (
              <span className="absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-background" />
            )}
          </div>
          <div className="leading-tight">
            <h1 className="text-sm font-bold tracking-tight text-foreground">
              {logoUrl ? (
                <img src={logoUrl} alt={siteName} className="h-5 w-auto" />
              ) : (
                siteName
              )}
            </h1>
            <p className="hidden text-[10px] text-muted-foreground sm:block">
              {siteTagline}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Service status — click to reconnect when offline */}
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={async () => {
                    if (connected && serviceOk) return
                    ensureConnected()
                    // Run a server-side health check to distinguish
                    // "service is down" from "gateway is blocking the socket".
                    const healthy = await checkHealth()
                    toast({
                      title: healthy
                        ? t('header.reconnecting')
                        : t('header.serviceDown'),
                      description: healthy
                        ? t('header.reconnectingDesc')
                        : t('header.serviceDownDesc'),
                    })
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                    connected && serviceOk
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : serviceHealth === 'healthy'
                        ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400 dark:hover:bg-amber-900/40 cursor-pointer'
                        : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-900/40 cursor-pointer'
                  }`}
                  title={connected && serviceOk ? undefined : t('header.reconnectingDesc')}
                >
                  {connected && serviceOk ? (
                    <Wifi className="h-3.5 w-3.5" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5 animate-pulse" />
                  )}
                  {connected && serviceOk
                    ? t('common.online')
                    : serviceHealth === 'healthy'
                      ? t('header.connecting')
                      : t('common.offline')}
                </button>
              </TooltipTrigger>
              <TooltipContent className="text-xs">
                {connected && serviceOk
                  ? t('header.online.tooltip')
                  : serviceHealth === 'healthy'
                    ? t('header.offline.tooltip')
                    : t('header.offline.tooltip')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Keyboard shortcuts button */}
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-full hover:bg-muted/60 hover:text-foreground transition-colors"
                  onClick={() => setShortcutsOpen(true)}
                >
                  <Keyboard className="h-4 w-4" />
                  <span className="sr-only">{t('header.shortcuts')}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="text-xs">
                {t('header.shortcuts.tooltip')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Sources — browse manga extension repos */}
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  data-action="repo-browser"
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 rounded-full hover:bg-muted/60 hover:text-foreground transition-colors"
                  onClick={() => setRepoOpen(true)}
                >
                  <Boxes className="h-4 w-4" />
                  <span className="sr-only">{t('header.sources')}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="text-xs">
                {t('header.sources.tooltip')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Cookie Jar — manage saved CF bypass cookies */}
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  data-action="cookie-jar"
                  variant="ghost"
                  size="icon"
                  className="relative h-9 w-9 rounded-full hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-950/40 dark:hover:text-amber-400 transition-colors"
                  onClick={() => setCookieOpen(true)}
                >
                  <Cookie className="h-4 w-4" />
                  {cookieCount > 0 && (
                    <span
                      className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-white ring-2 ring-background"
                      aria-label={t('header.cookieJar.count', { count: cookieCount })}
                    >
                      {cookieCount}
                    </span>
                  )}
                  <span className="sr-only">{t('header.cookieJar')}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="text-xs">
                {cookieCount > 0
                  ? t('header.cookieJar.saved', { count: cookieCount })
                  : t('header.cookieJar.tooltip')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Language switcher */}
          <LanguageSwitcher />

          {/* Theme toggle */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button data-action="theme-toggle" variant="ghost" size="icon" className="h-9 w-9 rounded-full hover:bg-accent transition-colors">
                <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                <span className="sr-only">{t('header.theme')}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[120px]">
              <DropdownMenuItem onClick={() => setTheme('light')} className="gap-2">
                <Sun className="h-4 w-4" />
                {t('header.theme.light')}
                {theme === 'light' && <span className="ms-auto text-xs">✓</span>}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('dark')} className="gap-2">
                <Moon className="h-4 w-4" />
                {t('header.theme.dark')}
                {theme === 'dark' && <span className="ms-auto text-xs">✓</span>}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('system')} className="gap-2">
                <Monitor className="h-4 w-4" />
                {t('header.theme.system')}
                {theme === 'system' && <span className="ms-auto text-xs">✓</span>}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <CookieJarPanel open={cookieOpen} onClose={() => setCookieOpen(false)} />
      <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <RepoBrowserDialog
        open={repoOpen}
        onClose={() => setRepoOpen(false)}
        onSelectSource={(baseUrl, sourceName) => {
          useSession.getState().setUrl(baseUrl)
          toast({
            title: t('parse.loadedFromSource', { source: sourceName }),
            description: t('parse.pasteUrlHint'),
          })
        }}
      />
    </header>
  )
}
