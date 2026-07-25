'use client'

import { create } from 'zustand'
import { io, type Socket } from 'socket.io-client'
import type { StartDownloadPayload, DownloadEvent } from '@shared/types'

export interface LogEntry {
  id: string
  level: 'info' | 'warn' | 'error' | 'success'
  message: string
  ts: number
}

export interface ChapterProgress {
  index: number
  total: number
  chapterTitle: string
  chapterNumber: number
  imageCount: number
  downloaded: number
  failed: number
  status: 'pending' | 'active' | 'done' | 'failed'
  fileSizeBytes?: number
  durationMs?: number
  downloadId?: string
}

interface DownloadState {
  // connection
  socket: Socket | null
  connected: boolean
  serviceOk: boolean
  /** Result of the server-side health check (independent of the socket). */
  serviceHealth: 'unknown' | 'healthy' | 'unreachable' | 'checking'

  // active job
  isDownloading: boolean
  jobId: string | null
  queueTotal: number
  chapters: ChapterProgress[]
  log: LogEntry[]
  startedAt: number | null
  finishedAt: number | null
  summary: { total: number; success: number; failed: number; durationMs: number; totalImages: number; avgSpeed: number } | null

  // last payload (for retry of failed chapters)
  lastPayload: StartDownloadPayload | null

  // actions
  connect: () => void
  disconnect: () => void
  /** Try to reconnect the socket if it's not connected. Returns true if connected. */
  ensureConnected: () => boolean
  /** Check the downloader service health via the Next.js server (no gateway). */
  checkHealth: () => Promise<boolean>
  startDownload: (payload: StartDownloadPayload) => boolean
  retryFailed: () => boolean
  retryChapter: (chapterIndex: number) => boolean
  cancelDownload: () => void
  reset: () => void
  clearLog: () => void
}

let logCounter = 0
const MAX_LOG = 400

export const useDownloadStore = create<DownloadState>((set, get) => ({
  socket: null,
  connected: false,
  serviceOk: false,
  serviceHealth: 'unknown',

  isDownloading: false,
  jobId: null,
  queueTotal: 0,
  chapters: [],
  log: [],
  startedAt: null,
  finishedAt: null,
  summary: null,
  lastPayload: null,

  connect: () => {
    if (get().socket) return
    // Connect to the downloader socket.io service on port 3003.
    //
    // Two access modes:
    //   1. Through the Caddy gateway (production): the page is served from the
    //      gateway origin, and every socket request includes ?XTransformPort=3003
    //      so Caddy routes it to port 3003. The downloader's socket.io server
    //      uses path: '/' (not the default /socket.io).
    //   2. Direct localhost access (development/testing): when the page is
    //      loaded from localhost:3000 (Next.js dev server directly, no gateway),
    //      the XTransformPort query is ignored by Next.js. In this case, connect
    //      directly to localhost:3003.
    const isLocalhostDirect =
      typeof window !== 'undefined' &&
      window.location.hostname === 'localhost' &&
      window.location.port === '3000'

    const socket = isLocalhostDirect
      ? io('http://localhost:3003', {
          path: '/',
          transports: ['polling', 'websocket'],
          upgrade: true,
          forceNew: true,
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 1500,
          reconnectionDelayMax: 5000,
          timeout: 10000,
        })
      : io({
          path: '/',
          query: { XTransformPort: 3003 },
          transports: ['polling', 'websocket'],
          upgrade: true,
          forceNew: true,
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 1500,
          reconnectionDelayMax: 5000,
          timeout: 10000,
        })

    // Debug instrumentation (readable via agent-browser eval).
    ;(globalThis as any).__socket = socket

    socket.on('connect', () => {
      set({ connected: true, serviceOk: true })
      socket.emit('ping-service')
    })
    socket.on('disconnect', () => set({ connected: false }))
    socket.on('connect_error', (err: any) => {
      console.warn('[downloader] socket connect_error:', err?.message || err)
      set({ connected: false, serviceOk: false })
    })
    socket.on('pong-service', () => set({ serviceOk: true }))

    socket.on('download:accepted', ({ jobId }: { jobId: string }) => {
      set({ jobId, isDownloading: true, startedAt: Date.now(), finishedAt: null, summary: null })
    })

    socket.on('download:event', (e: DownloadEvent) => {
      switch (e.type) {
        case 'queue':
          set({ queueTotal: e.total, chapters: [], summary: null })
          break
        case 'chapter-start': {
          const chapters = get().chapters.slice()
          chapters[e.index] = {
            index: e.index,
            total: e.total,
            chapterTitle: e.chapterTitle,
            chapterNumber: e.chapterNumber,
            imageCount: e.imageCount,
            downloaded: 0,
            failed: 0,
            status: 'active',
          }
          set({ chapters })
          break
        }
        case 'image-progress': {
          const chapters = get().chapters.slice()
          const cur = chapters[e.index]
          // Resilient to missed chapter-start events (brief socket disconnects):
          // if the chapter wasn't initialized, create it now from the progress data.
          chapters[e.index] = {
            index: e.index,
            total: e.total,
            chapterTitle: cur?.chapterTitle || e.chapterTitle,
            chapterNumber: cur?.chapterNumber ?? e.index + 1,
            imageCount: e.total,
            downloaded: e.downloaded,
            failed: e.failed,
            status: 'active',
          }
          set({ chapters })
          break
        }
        case 'chapter-complete': {
          const chapters = get().chapters.slice()
          chapters[e.index] = {
            ...(chapters[e.index] || {
              index: e.index,
              total: e.total,
              chapterTitle: e.chapterTitle,
              chapterNumber: e.chapterNumber,
              imageCount: e.imageCount,
              downloaded: e.imageCount,
              failed: 0,
              status: 'done',
            }),
            status: 'done',
            downloaded: e.imageCount,
            fileSizeBytes: e.fileSizeBytes,
            durationMs: e.durationMs,
            downloadId: e.downloadId,
          }
          set({ chapters })
          break
        }
        case 'chapter-failed': {
          const chapters = get().chapters.slice()
          chapters[e.index] = {
            index: e.index,
            total: e.total,
            chapterTitle: e.chapterTitle,
            chapterNumber: 0,
            imageCount: 0,
            downloaded: 0,
            failed: 0,
            status: 'failed',
          }
          set({ chapters })
          break
        }
        case 'bypass': {
          // Browser-bypass stage updates — surface as info log entries so the
          // user sees live progress while the headless browser is solving CF.
          const entry: LogEntry = {
            id: `${Date.now()}-${logCounter++}`,
            level: 'info',
            message: `[bypass] ${e.message}`,
            ts: Date.now(),
          }
          const log = [entry, ...get().log].slice(0, MAX_LOG)
          set({ log })
          break
        }
        case 'log': {
          const entry: LogEntry = {
            id: `${Date.now()}-${logCounter++}`,
            level: e.level,
            message: e.message,
            ts: Date.now(),
          }
          const log = [entry, ...get().log].slice(0, MAX_LOG)
          set({ log })
          break
        }
        case 'complete': {
          set({
            isDownloading: false,
            finishedAt: Date.now(),
            summary: {
              total: e.total,
              success: e.success,
              failed: e.failed,
              durationMs: e.durationMs,
              totalImages: e.totalImages,
              avgSpeed: e.avgSpeed,
            },
          })
          break
        }
      }
    })

    set({ socket })
  },

  disconnect: () => {
    const { socket } = get()
    if (socket) {
      socket.disconnect()
      set({ socket: null, connected: false })
    }
  },

  ensureConnected: () => {
    const { socket, connected } = get()
    // Already connected — nothing to do
    if (socket && connected) return true
    // Socket exists but isn't connected — try to reconnect
    if (socket && !connected) {
      if (!socket.active) {
        socket.connect()
      }
      return false // still connecting
    }
    // No socket at all — create a fresh one
    get().connect()
    return false
  },

  checkHealth: async () => {
    set({ serviceHealth: 'checking' })
    try {
      const res = await fetch('/api/downloader/health', { cache: 'no-store' })
      const data = await res.json().catch(() => ({ ok: false }))
      if (data.ok) {
        set({ serviceHealth: 'healthy' })
        return true
      }
      set({ serviceHealth: 'unreachable' })
      return false
    } catch {
      set({ serviceHealth: 'unreachable' })
      return false
    }
  },

  startDownload: (payload) => {
    const { socket, connected } = get()
    if (!socket || !connected) {
      // Try to reconnect
      get().ensureConnected()
      return false
    }
    set({
      isDownloading: true,
      chapters: [],
      log: [],
      summary: null,
      startedAt: Date.now(),
      finishedAt: null,
      lastPayload: payload,
    })
    socket.emit('start-download', payload)
    return true
  },

  retryFailed: () => {
    const { socket, connected, lastPayload, chapters } = get()
    if (!socket || !connected || !lastPayload) {
      if (!socket || !connected) get().ensureConnected()
      return false
    }
    // Collect the chapters that failed in the last run.
    const failedChapters = chapters
      .filter((c) => c.status === 'failed')
      .map((c) => ({
        url: (lastPayload.chapters.find((ch) => ch.number === c.chapterNumber)?.url) || '',
        title: c.chapterTitle,
        number: c.chapterNumber,
      }))
      .filter((c) => c.url)
    if (!failedChapters.length) return false
    const retryPayload: StartDownloadPayload = {
      ...lastPayload,
      chapters: failedChapters,
    }
    set({
      isDownloading: true,
      // Keep the chapter list but mark failed ones as pending again.
      chapters: chapters.map((c) =>
        c.status === 'failed' ? { ...c, status: 'pending', downloaded: 0, failed: 0 } : c,
      ),
      summary: null,
      startedAt: Date.now(),
      finishedAt: null,
      log: [
        {
          id: `${Date.now()}-${logCounter++}`,
          level: 'info' as const,
          message: `Retrying ${failedChapters.length} failed chapter(s)…`,
          ts: Date.now(),
        },
        ...get().log,
      ].slice(0, MAX_LOG),
      lastPayload: retryPayload,
    })
    socket.emit('start-download', retryPayload)
    return true
  },

  retryChapter: (chapterIndex: number) => {
    const { socket, connected, lastPayload, chapters } = get()
    if (!socket || !connected || !lastPayload) {
      if (!socket || !connected) get().ensureConnected()
      return false
    }
    const target = chapters[chapterIndex]
    if (!target || target.status !== 'failed') return false
    // Find the original chapter payload by matching chapter number
    const original = lastPayload.chapters.find((ch) => ch.number === target.chapterNumber)
    if (!original) return false
    const retryPayload: StartDownloadPayload = {
      ...lastPayload,
      chapters: [original],
    }
    // Mark only this one chapter as pending; keep others as-is
    const updatedChapters = chapters.slice()
    updatedChapters[chapterIndex] = {
      ...target,
      status: 'pending',
      downloaded: 0,
      failed: 0,
    }
    set({
      isDownloading: true,
      chapters: updatedChapters,
      summary: null,
      startedAt: Date.now(),
      finishedAt: null,
      log: [
        {
          id: `${Date.now()}-${logCounter++}`,
          level: 'info' as const,
          message: `Retrying "${target.chapterTitle}"…`,
          ts: Date.now(),
        },
        ...get().log,
      ].slice(0, MAX_LOG),
      lastPayload: retryPayload,
    })
    socket.emit('start-download', retryPayload)
    return true
  },

  cancelDownload: () => {
    const { socket } = get()
    socket?.emit('cancel-download')
  },

  reset: () => {
    set({
      isDownloading: false,
      jobId: null,
      queueTotal: 0,
      chapters: [],
      summary: null,
      startedAt: null,
      finishedAt: null,
    })
  },

  clearLog: () => set({ log: [] }),
}))
