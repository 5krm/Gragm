/**
 * Client-side admin helpers.
 *
 * `useAdmin()` checks the current session via /api/admin/me and exposes
 * login/logout helpers. Used by the admin shell to gate the whole panel.
 */
'use client'

import { useCallback, useEffect, useState } from 'react'

interface AdminState {
  loading: boolean
  authenticated: boolean
  username: string | null
  error: string | null
}

export function useAdmin() {
  const [state, setState] = useState<AdminState>({
    loading: true,
    authenticated: false,
    username: null,
    error: null,
  })

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/me', { credentials: 'include' })
      if (res.ok) {
        const data = await res.json()
        setState({
          loading: false,
          authenticated: !!data.authenticated,
          username: data.username ?? null,
          error: null,
        })
      } else {
        setState({ loading: false, authenticated: false, username: null, error: null })
      }
    } catch {
      setState({ loading: false, authenticated: false, username: null, error: 'Network error' })
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/admin/me', { credentials: 'include' })
        if (cancelled) return
        if (res.ok) {
          const data = await res.json()
          setState({
            loading: false,
            authenticated: !!data.authenticated,
            username: data.username ?? null,
            error: null,
          })
        } else {
          setState({ loading: false, authenticated: false, username: null, error: null })
        }
      } catch {
        if (cancelled) return
        setState({ loading: false, authenticated: false, username: null, error: 'Network error' })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(
    async (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ username, password }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) return { ok: false, error: data?.error ?? 'Login failed' }
        await refresh()
        return { ok: true }
      } catch {
        return { ok: false, error: 'Network error' }
      }
    },
    [refresh],
  )

  const logout = useCallback(async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' })
    } catch {}
    await refresh()
  }, [refresh])

  return { ...state, login, logout, refresh }
}

/** Tiny fetch wrapper that includes credentials and parses JSON. */
export async function adminFetch<T = unknown>(
  url: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  try {
    const res = await fetch(url, {
      ...init,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    })
    const text = await res.text()
    const data = text ? JSON.parse(text) : {}
    if (!res.ok) {
      return { ok: false, error: data?.error ?? `HTTP ${res.status}`, status: res.status }
    }
    return { ok: true, data: data as T }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error', status: 0 }
  }
}
