/**
 * i18n runtime for MangaGrabber.
 *
 * - Zustand store holds the active `lang` ('en' | 'ar') and persists it to
 *   localStorage (key: `mg-lang`).
 * - The `useI18n()` hook exposes `lang`, `dir`, `t()`, `setLang()`.
 * - A small `<I18nBoot>` component syncs `<html lang dir>` on every change so
 *   Tailwind's `rtl:` variant + the browser's directional defaults kick in.
 */

'use client'

import { create } from 'zustand'
import { useEffect } from 'react'
import { translate, type Lang, DEFAULT_LANG, LANGUAGES } from './translations'

const STORAGE_KEY = 'mg-lang'

function readStoredLang(): Lang {
  if (typeof window === 'undefined') return DEFAULT_LANG
  try {
    const v = window.localStorage.getItem(STORAGE_KEY)
    if (v === 'en' || v === 'ar') return v
  } catch {
    /* ignore */
  }
  return DEFAULT_LANG
}

function dirFor(lang: Lang): 'ltr' | 'rtl' {
  return LANGUAGES.find((l) => l.code === lang)?.dir ?? 'ltr'
}

interface I18nState {
  lang: Lang
  setLang: (l: Lang) => void
}

export const useI18nStore = create<I18nState>((set) => ({
  lang: DEFAULT_LANG, // SSR-safe default; hydrated on client
  setLang: (l) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, l)
      } catch {
        /* ignore */
      }
    }
    set({ lang: l })
  },
}))

/**
 * Hydrate the store from localStorage on the client. Must run inside a
 * component (called by <I18nBoot />) so it only runs after mount, avoiding
 * hydration mismatches.
 */
function hydrate() {
  const stored = readStoredLang()
  if (stored !== useI18nStore.getState().lang) {
    useI18nStore.setState({ lang: stored })
  }
}

/** Selector hook — returns everything components need. */
export function useI18n() {
  const lang = useI18nStore((s) => s.lang)
  const setLang = useI18nStore((s) => s.setLang)
  return {
    lang,
    dir: dirFor(lang),
    isRTL: dirFor(lang) === 'rtl',
    setLang,
    /** Translate a key, substituting {placeholder} params. */
    t: (key: string, params?: Record<string, string | number>) =>
      translate(lang, key, params),
  }
}

/**
 * Mount-once component that:
 *  1. Hydrates the language from localStorage.
 *  2. Sets `document.documentElement.lang` + `dir` whenever it changes.
 *  3. Reflects the choice on `<body>` via a `dir` attribute too (some CSS
 *     utilities read from body rather than html).
 *
 * Render this once near the app root (inside <Providers />).
 */
export function I18nBoot() {
  const lang = useI18nStore((s) => s.lang)

  // Hydrate once on mount (client-only).
  useEffect(() => {
    hydrate()
  }, [])

  // Sync <html lang dir> whenever lang changes.
  useEffect(() => {
    const dir = dirFor(lang)
    const html = document.documentElement
    html.setAttribute('lang', lang)
    html.setAttribute('dir', dir)
    // Also set on body for good measure (Tailwind's rtl: variant keys off dir).
    document.body.setAttribute('dir', dir)
  }, [lang])

  return null
}
