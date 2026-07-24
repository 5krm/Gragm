'use client'

/**
 * Custom 404 page.
 *
 * Friendly not-found UI with a link back home. Kept as a client component so
 * it matches the rest of the app's interactive style and works under the
 * existing Providers tree.
 */

import Link from 'next/link'
import { Home, Search, BookOpen } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="w-full max-w-md text-center space-y-6">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
          <BookOpen className="h-10 w-10 text-primary" />
        </div>

        <div className="space-y-2">
          <p className="text-6xl font-black tracking-tighter text-muted-foreground/30">404</p>
          <h1 className="text-2xl font-bold tracking-tight">Page not found</h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            The page you&apos;re looking for doesn&apos;t exist or may have been
            moved. Head back to the homepage to start a new download.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Home className="h-4 w-4" />
            Go home
          </Link>
          <Link
            href="/?focus=search"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium transition-colors hover:bg-muted"
          >
            <Search className="h-4 w-4" />
            Search manga
          </Link>
        </div>
      </div>
    </div>
  )
}
