'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { BookOpenCheck, Wifi, WifiOff, Zap, Sun, Moon, Monitor, Keyboard, Cookie, Boxes } from 'lucide-react'
import { KeyboardShortcutsDialog } from '@/components/manga/keyboard-shortcuts-dialog'
import { motion } from 'framer-motion'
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
import { useToast } from '@/hooks/use-toast'
import { useSession } from '@/lib/session'
import { getAllSavedBypasses } from '@/lib/cookieJar'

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
    // Re-check on a short interval so the badge updates after closing the modal
    const id = setInterval(refresh, 2000)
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
  const connect = useDownloadStore((s) => s.connect)
  const isDownloading = useDownloadStore((s) => s.isDownloading)
  const { setTheme, theme } = useTheme()
  const [cookieOpen, setCookieOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [repoOpen, setRepoOpen] = useState(false)
  const cookieCount = useCookieCount()
  const { toast } = useToast()

  useEffect(() => {
    connect()
    const id = setInterval(() => {
      const s = useDownloadStore.getState().socket
      s?.emit('ping-service')
    }, 10000)
    return () => clearInterval(id)
  }, [connect])

  return (
    <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <motion.div
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="relative grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-lg shadow-rose-500/25 dark:shadow-rose-500/10"
          >
            <BookOpenCheck className="h-5 w-5" />
            <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-amber-400 text-[9px] font-black text-amber-950 ring-2 ring-background">
              <Zap className="h-2.5 w-2.5" />
            </span>
            {isDownloading && (
              <motion.span
                className="absolute -bottom-1 -left-1 grid h-3 w-3 place-items-center rounded-full bg-emerald-400 ring-1 ring-background"
                animate={{ scale: [1, 1.3, 1], opacity: [1, 0.5, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
              />
            )}
          </motion.div>
          <div className="leading-tight">
            <h1 className="text-base font-extrabold tracking-tight text-foreground sm:text-lg">
              Manga<span className="text-rose-600 dark:text-rose-400">Grabber</span>
            </h1>
            <p className="hidden text-[11px] font-medium text-muted-foreground sm:block">
              Hybrid Fast Downloader · Cloudflare-aware · PDF · CBZ · ZIP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Service status */}
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <motion.span
                  layout
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 transition-colors ${
                    connected && serviceOk
                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:ring-emerald-800'
                      : 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/50 dark:text-rose-400 dark:ring-rose-800'
                  }`}
                >
                  {connected && serviceOk ? (
                    <>
                      <motion.span
                        aria-hidden
                        animate={{ scale: [1, 1.4, 1], opacity: [1, 0.5, 1] }}
                        transition={{ duration: 1.6, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.3 }}
                        className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400"
                      />
                      <Wifi className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <WifiOff className="h-3.5 w-3.5" />
                  )}
                  {connected && serviceOk ? 'Online' : 'Offline'}
                </motion.span>
              </TooltipTrigger>
              <TooltipContent className="text-xs">
                {connected && serviceOk
                  ? 'Downloader service connected via WebSocket'
                  : 'Downloader service not reachable — downloads will not work'}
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
                  <span className="sr-only">Keyboard shortcuts</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="text-xs">
                View keyboard shortcuts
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
                  <span className="sr-only">Browse manga sources</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="text-xs">
                Browse manga sources — pick a site to parse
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
                    <motion.span
                      key={cookieCount}
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                      className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-background"
                      aria-label={`${cookieCount} saved cookie sessions`}
                    >
                      {cookieCount}
                    </motion.span>
                  )}
                  <span className="sr-only">Cookie Jar</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="text-xs">
                Cookie Jar{cookieCount > 0 ? ` · ${cookieCount} saved` : ' — manage saved Cloudflare bypass cookies'}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Theme toggle */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button data-action="theme-toggle" variant="ghost" size="icon" className="h-9 w-9 rounded-full hover:bg-accent transition-colors">
                <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                <span className="sr-only">Toggle theme</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[120px]">
              <DropdownMenuItem onClick={() => setTheme('light')} className="gap-2">
                <Sun className="h-4 w-4" />
                Light
                {theme === 'light' && <span className="ml-auto text-xs">✓</span>}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('dark')} className="gap-2">
                <Moon className="h-4 w-4" />
                Dark
                {theme === 'dark' && <span className="ml-auto text-xs">✓</span>}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('system')} className="gap-2">
                <Monitor className="h-4 w-4" />
                System
                {theme === 'system' && <span className="ml-auto text-xs">✓</span>}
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
            title: `Loaded ${sourceName}`,
            description: 'Paste a series URL from this site to parse',
          })
        }}
      />
    </header>
  )
}
