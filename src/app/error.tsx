'use client'

/**
 * Route-level error boundary.
 *
 * Catches errors thrown while rendering any page/route (but NOT the root
 * layout — that's handled by global-error.tsx). Shows a friendly recovery
 * UI with a retry button instead of a blank/broken page.
 */

import { useEffect } from 'react'
import { RefreshCw, Home, AlertTriangle } from 'lucide-react'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[MangaGrabber] route error boundary:', error)
  }, [error])

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="w-full max-w-md text-center space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950/50">
          <AlertTriangle className="h-8 w-8 text-amber-600 dark:text-amber-400" />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight">This section failed to load</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            An error occurred while rendering this part of the page. You can
            retry without losing the rest of the site.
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
          </pre>
        </details>
      </div>
    </div>
  )
}
