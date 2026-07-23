'use client'

import { useEffect, useRef } from 'react'
import { useSiteConfig } from '@/lib/admin/use-site-config'
import type { AdPlacement } from '@/lib/admin/types'

interface AdSlotProps {
  placement: AdPlacement
  className?: string
}

/**
 * Renders all active ad units for a given placement.
 *
 * Each ad unit's `content` (HTML/JS) is injected into a detached container
 * first, then any <script> tags are re-created and appended to the live DOM
 * so they actually execute (innerHTML-embedded scripts don't run). This
 * supports AdSense, Adsterra, PropellerAds and custom HTML ads.
 *
 * Idempotent per ad id — won't double-render on re-renders.
 */
export function AdSlot({ placement, className }: AdSlotProps) {
  const config = useSiteConfig((s) => s.config)
  const containerRef = useRef<HTMLDivElement>(null)
  const rendered = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (!config || !containerRef.current) return
    const ads = config.ads[placement] ?? []
    const container = containerRef.current

    for (const ad of ads) {
      if (rendered.current.has(ad.id)) continue
      const wrapper = document.createElement('div')
      wrapper.setAttribute('data-ad-id', ad.id)
      wrapper.setAttribute('data-ad-placement', placement)
      wrapper.innerHTML = ad.content
      // Re-create script nodes so they execute
      wrapper.querySelectorAll('script').forEach((oldScript) => {
        const newScript = document.createElement('script')
        for (const attr of Array.from(oldScript.attributes)) {
          newScript.setAttribute(attr.name, attr.value)
        }
        newScript.textContent = oldScript.textContent
        oldScript.replaceWith(newScript)
      })
      container.appendChild(wrapper)
      rendered.current.add(ad.id)
    }
  }, [config, placement])

  const ads = config?.ads[placement] ?? []
  if (ads.length === 0) return null

  return <div ref={containerRef} className={className} data-mg-ad-slot={placement} />
}
