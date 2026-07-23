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
        const s = document.createElement('script')
        s.src = p.scriptUrl
        s.async = true
        if (p.clientId) s.setAttribute('data-ad-client', p.clientId)
        s.setAttribute('data-mg', '1')
        head.appendChild(s)
        injected.current.add(key)
      }
      const hkey = `prov-head-${p.id}`
      if (p.headScript && !injected.current.has(hkey)) {
        // Wrap in a template so the script tags inside actually execute
        const wrap = document.createElement('div')
        wrap.innerHTML = p.headScript
        // Move script elements to head (div-embedded scripts don't run)
        wrap.querySelectorAll('script').forEach((oldScript) => {
          const newScript = document.createElement('script')
          for (const attr of Array.from(oldScript.attributes)) {
            newScript.setAttribute(attr.name, attr.value)
          }
          newScript.textContent = oldScript.textContent
          head.appendChild(newScript)
        })
        injected.current.add(hkey)
      }
    }

    // Custom head script
    if (config.customHeadScript && !injected.current.has('custom-head')) {
      const wrap = document.createElement('div')
      wrap.innerHTML = config.customHeadScript
      wrap.querySelectorAll('script').forEach((oldScript) => {
        const newScript = document.createElement('script')
        for (const attr of Array.from(oldScript.attributes)) {
          newScript.setAttribute(attr.name, attr.value)
        }
        newScript.textContent = oldScript.textContent
        head.appendChild(newScript)
      })
      injected.current.add('custom-head')
    }

    // Custom body script
    if (config.customBodyScript && !injected.current.has('custom-body')) {
      const wrap = document.createElement('div')
      wrap.innerHTML = config.customBodyScript
      wrap.querySelectorAll('script').forEach((oldScript) => {
        const newScript = document.createElement('script')
        for (const attr of Array.from(oldScript.attributes)) {
          newScript.setAttribute(attr.name, attr.value)
        }
        newScript.textContent = oldScript.textContent
        body.appendChild(newScript)
      })
      injected.current.add('custom-body')
    }
  }, [config])

  return null
}
