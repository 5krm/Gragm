'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { useSiteConfigBoot } from '@/lib/admin/use-site-config'
import { SiteScriptInjector } from '@/components/site/site-script-injector'
import { I18nBoot } from '@/lib/i18n'

/** Triggers the initial /api/site-config fetch on app mount. */
function SiteConfigBoot() {
  useSiteConfigBoot()
  return null
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  )
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {/* reducedMotion="user" disables transforms for users with prefers-reduced-motion */}
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={client}>
          <SiteConfigBoot />
          <I18nBoot />
          <SiteScriptInjector />
          {children}
        </QueryClientProvider>
      </MotionConfig>
    </ThemeProvider>
  )
}
