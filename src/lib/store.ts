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

  // active job
  isDownloading: boolean
  jobId: string | null
  queueTotal: number
  chapters: ChapterProgress[]
  log: LogEntry[]
  startedAt: number | null
  finishedAt: number | null
  summary: { total: number; success: number; failed: number; durationMs: number; totalImages: number; avgSpeed: number } | null

  // actions
  connect: () => void
  disconnect: () => void
  startDownload: (payload: StartDownloadPayload) => void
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

  isDownloading: false,
  jobId: null,
  queueTotal: 0,
  chapters: [],
  log: [],
  startedAt: null,
  finishedAt: null,
  summary: null,

  connect: () => {
    if (get().socket) return
    // Connect through the Caddy gateway: every polling/websocket request
    // includes ?XTransformPort=3003 so Caddy routes it to the downloader
    // service on port 3003. The downloader's socket.io server is configured
    // with path: '/' (not the default /socket.io), so we set path: '/' here.
    const socket = io({
      path: '/',
      query: { XTransformPort: 3003 },
      transports: ['polling', 'websocket'],
      upgrade: true,
      forceNew: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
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
          if (cur) {
            chapters[e.index] = {
              ...cur,
              downloaded: e.downloaded,
              failed: e.failed,
              imageCount: e.total,
              status: 'active',
            }
            set({ chapters })
          }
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

  startDownload: (payload) => {
    const { socket, connected } = get()
    if (!socket || !connected) return
    set({
      isDownloading: true,
      chapters: [],
      log: [],
      summary: null,
      startedAt: Date.now(),
      finishedAt: null,
    })
    socket.emit('start-download', payload)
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
