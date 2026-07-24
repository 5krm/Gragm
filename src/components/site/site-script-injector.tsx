'use client'

import { useEffect, useRef } from 'react'
import { useSiteConfig } from '@/lib/admin/use-site-config'

/**
 * Injects ad-provider <script src> tags, inline head scripts, body scripts
 * and a dynamic favicon into the document. Runs once after the site config
 * loads. Scripts are appended to <head> / <body> directly so ad-network
 * SDKs can execute normally.
 *
 * Idempotent: tracks injected nodes by id and won't double-inject.
 */
export function SiteScriptInjector() {
  const config = useSiteConfig((s) => s.config)
  const injected = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!config) return

    const head = document.head
    const body = document.body

    /** Safely re-create inline <script> nodes from an HTML string so they
     *  actually execute (scripts embedded via innerHTML don't run). Any
     *  error in a single script is contained so one bad admin snippet can't
     *  break the whole page. */
    const injectInlineScripts = (html: string, target: HTMLElement, key: string) => {
      try {
        const wrap = document.createElement('div')
        wrap.innerHTML = html
        wrap.querySelectorAll('script').forEach((oldScript) => {
          try {
            const newScript = document.createElement('script')
            for (const attr of Array.from(oldScript.attributes)) {
              newScript.setAttribute(attr.name, attr.value)
            }
            newScript.textContent = oldScript.textContent
            target.appendChild(newScript)
          } catch {
            /* skip a single bad script node */
          }
        })
        injected.current.add(key)
      } catch (e) {
        console.warn('[SiteScriptInjector] failed to inject inline script:', e)
        injected.current.add(key) // don't retry forever
      }
    }

    // Favicon
    if (config.faviconUrl && !injected.current.has('favicon')) {
      let link = document.querySelector<HTMLLinkElement>('link[rel="icon"][data-mg]')
      if (!link) {
        link = document.createElement('link')
        link.rel = 'icon'
        link.setAttribute('data-mg', '1')
        head.appendChild(link)
      }
      link.href = config.faviconUrl
      injected.current.add('favicon')
    }

    // Ad provider script URLs
    for (const p of config.adProviders) {
      const key = `prov-script-${p.id}`
      if (p.scriptUrl && !injected.current.has(key)) {
        try {
          const s = document.createElement('script')
          s.src = p.scriptUrl
          s.async = true
          if (p.clientId) s.setAttribute('data-ad-client', p.clientId)
          s.setAttribute('data-mg', '1')
          head.appendChild(s)
        } catch (e) {
          console.warn('[SiteScriptInjector] failed to inject provider script:', e)
        }
        injected.current.add(key)
      }
      const hkey = `prov-head-${p.id}`
      if (p.headScript && !injected.current.has(hkey)) {
        injectInlineScripts(p.headScript, head, hkey)
      }
    }

    // Custom head script
    if (config.customHeadScript && !injected.current.has('custom-head')) {
      injectInlineScripts(config.customHeadScript, head, 'custom-head')
    }

    // Custom body script
    if (config.customBodyScript && !injected.current.has('custom-body')) {
      injectInlineScripts(config.customBodyScript, body, 'custom-body')
    }
  }, [config])

  return null
}
