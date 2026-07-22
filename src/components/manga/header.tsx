'use client'

import { useEffect } from 'react'
import { BookOpenCheck, Wifi, WifiOff, Zap } from 'lucide-react'
import { useDownloadStore } from '@/lib/store'

export function Header() {
  const connected = useDownloadStore((s) => s.connected)
  const serviceOk = useDownloadStore((s) => s.serviceOk)
  const connect = useDownloadStore((s) => s.connect)

  useEffect(() => {
    connect()
    const id = setInterval(() => {
      const s = useDownloadStore.getState().socket
      s?.emit('ping-service')
    }, 10000)
    return () => clearInterval(id)
  }, [connect])

  return (
    <header className="sticky top-0 z-40 border-b border-rose-100/70 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="relative grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-lg shadow-rose-500/30">
            <BookOpenCheck className="h-5 w-5" />
            <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-amber-400 text-[9px] font-black text-amber-950 ring-2 ring-white">
              <Zap className="h-2.5 w-2.5" />
            </span>
          </div>
          <div className="leading-tight">
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
              Manga<span className="text-rose-600">Grabber</span>
            </h1>
            <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
              Hybrid Fast Downloader · Cloudflare-aware · PDF export
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 transition-colors ${
              connected && serviceOk
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                : 'bg-rose-50 text-rose-700 ring-rose-200'
            }`}
          >
            {connected && serviceOk ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            {connected && serviceOk ? 'Downloader online' : 'Service offline'}
          </span>
        </div>
      </div>
    </header>
  )
}
