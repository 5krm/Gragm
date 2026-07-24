'use client'

/**
 * Top-level error boundary.
 *
 * This catches errors that escape the root layout itself (e.g. errors thrown
 * while rendering <html>/<body> or the <Providers> tree). It MUST include its
 * own <html> and <body> tags because Next.js replaces the root layout entirely
 * when this boundary activates.
 *
 * Without this file, a production render crash in the root layout surfaces as
 * a raw browser error / blank page (one of the common causes of "the published
 * site is broken while dev works fine").
 */

import { useEffect } from 'react'
import { RefreshCw, Home, AlertTriangle } from 'lucide-react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log to the console so it surfaces in production diagnostics.
    console.error('[MangaGrabber] global error boundary:', error)
  }, [error])

  return (
    <html lang="en" dir="ltr">
      <body
        className="min-h-screen bg-background text-foreground antialiased flex items-center justify-center p-6"
        style={{ fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' }}
      >
        <div className="w-full max-w-md text-center space-y-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/50">
            <AlertTriangle className="h-8 w-8 text-amber-600 dark:text-amber-400" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight">Something went wrong</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              The page hit an unexpected error while loading. This is usually
              temporary — please try again. If the problem persists, the site
              admin has been notified.
            </p>
          </div>

          {error?.digest && (
            <p className="text-[10px] font-mono text-muted-foreground/60 break-all">
              ref: {error.digest}
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={reset}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <RefreshCw className="h-4 w-4" />
              Try again
            </button>
            <a
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
            >
              <Home className="h-4 w-4" />
              Go home
            </a>
          </div>

          <details className="text-left text-xs text-muted-foreground bg-muted/40 rounded-lg p-3">
            <summary className="cursor-pointer select-none font-medium">
              Technical details
            </summary>
            <pre className="mt-2 whitespace-pre-wrap break-all font-mono text-[10px] leading-relaxed">
              {error?.message || 'Unknown error'}
              {error?.stack ? `\n\n${error.stack}` : ''}
            </pre>
          </details>
        </div>
      </body>
    </html>
  )
}
