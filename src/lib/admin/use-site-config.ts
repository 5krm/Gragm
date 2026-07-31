/**
 * Client-side site config store.
 *
 * Fetches /api/site-config once on app mount and shares the result across
 * all components (header, footer, hero, ad slots, announcement banner).
 * The store is intentionally simple — no invalidation, just a 5-min TTL
 * refetch so admin edits show up eventually without hammering the API.
 */
'use client'

import { create } from 'zustand'
import { useEffect } from 'react'
import type { PublicSiteConfig } from '@/lib/admin/types'

interface SiteConfigState {
  config: PublicSiteConfig | null
  loading: boolean
  error: string | null
  fetchedAt: number
  fetch: () => Promise<void>
}

const TTL_MS = 5 * 60 * 1000 // refetch at most every 5 minutes

export const useSiteConfig = create<SiteConfigState>((set, get) => ({
  config: null,
  loading: false,
  error: null,
  fetchedAt: 0,
  fetch: async () => {
    const { fetchedAt, loading } = get()
    if (loading) return
    if (fetchedAt && Date.now() - fetchedAt < TTL_MS) return
    set({ loading: true })
    try {
      const res = await fetch('/api/site-config', { credentials: 'include' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const config: PublicSiteConfig = await res.json()
      set({ config, loading: false, error: null, fetchedAt: Date.now() })
    } catch (e) {
      set({
        loading: false,
        error: e instanceof Error ? e.message : 'Failed to load site config',
      })
    }
  },
}))

/** Convenience hook that triggers the initial fetch on mount. */
export function useSiteConfigBoot() {
  const fetch = useSiteConfig((s) => s.fetch)
  useEffect(() => {
    void fetch()
  }, [fetch])
}
