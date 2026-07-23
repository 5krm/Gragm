'use client'

import { useSiteConfig } from '@/lib/admin/use-site-config'

/**
 * Renders the admin-configured custom header HTML directly below the navbar.
 * The HTML is injected via dangerouslySetInnerHTML (admin-trusted content).
 */
export function CustomHeaderHtml() {
  const config = useSiteConfig((s) => s.config)
  const html = config?.headerHtml
  if (!html) return null
  return (
    <div
      className="admin-header-html border-b border-border"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
