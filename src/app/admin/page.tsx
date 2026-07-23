'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Download,
  FileText,
  HardDrive,
  BookOpen,
  Megaphone,
  Plug,
  Boxes,
  Languages,
  TrendingUp,
  Loader2,
  ArrowRight,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { adminFetch } from '@/lib/admin/client'
import type { AdminStats } from '@/lib/admin/types'
import { formatBytes } from '@/lib/format'

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent,
}: {
  label: string
  value: string | number
  sub?: string
  icon: React.ComponentType<{ className?: string }>
  accent: string
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {label}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{value}</p>
            {sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>}
          </div>
          <div className={`grid h-9 w-9 place-items-center rounded-lg ${accent}`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    adminFetch<AdminStats>('/api/admin/stats').then((res) => {
      if (cancelled) return
      if (res.ok) setStats(res.data)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  if (loading || !stats) {
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const quickLinks = [
    { href: '/admin/settings', label: 'Edit site name, logo, footer', icon: '⚙️' },
    { href: '/admin/ads', label: 'Create a new ad unit', icon: '📣' },
    { href: '/admin/ad-providers', label: 'Connect AdSense / Adsterra', icon: '🔌' },
    { href: '/admin/repos', label: 'Add a manga repo', icon: '📦' },
    { href: '/admin/languages', label: 'Enable a language', icon: '🌍' },
    { href: '/admin/downloads', label: 'View all downloads', icon: '⬇️' },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Overview of your site — manage everything from here.
        </p>
      </div>

      {/* Top stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Downloads"
          value={stats.downloads.toLocaleString()}
          sub={`${stats.pages.toLocaleString()} pages`}
          icon={Download}
          accent="bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
        />
        <StatCard
          label="Total size"
          value={formatBytes(stats.sizeBytes)}
          sub={`${stats.manga} manga tracked`}
          icon={HardDrive}
          accent="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
        />
        <StatCard
          label="Ads"
          value={stats.ads}
          sub={`${stats.activeAds} active`}
          icon={Megaphone}
          accent="bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"
        />
        <StatCard
          label="Ad providers"
          value={stats.adProviders}
          sub={`${stats.activeAdProviders} active`}
          icon={Plug}
          accent="bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
        />
      </div>

      {/* Secondary stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Repos"
          value={stats.repos}
          sub={`${stats.activeRepos} active`}
          icon={Boxes}
          accent="bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300"
        />
        <StatCard
          label="Languages"
          value={stats.languages}
          sub={`${stats.activeLanguages} active`}
          icon={Languages}
          accent="bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/40 dark:text-fuchsia-300"
        />
        <StatCard
          label="Manga"
          value={stats.manga}
          sub="in history"
          icon={BookOpen}
          accent="bg-teal-100 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300"
        />
        <StatCard
          label="Pages served"
          value={stats.pages.toLocaleString()}
          sub="all downloads"
          icon={FileText}
          accent="bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300"
        />
      </div>

      {/* Recent downloads */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
            Recent downloads
          </CardTitle>
          <Link href="/admin/downloads">
            <Button variant="ghost" size="sm" className="gap-1 text-xs">
              View all <ArrowRight className="h-3 w-3" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {stats.recentDownloads.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No downloads yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {stats.recentDownloads.map((d) => (
                <li key={d.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {d.mangaTitle}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{d.chapterTitle}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {d.format}
                    </Badge>
                    <Badge
                      variant={
                        d.status === 'completed'
                          ? 'default'
                          : d.status === 'failed'
                            ? 'destructive'
                            : 'secondary'
                      }
                      className="text-[10px]"
                    >
                      {d.status}
                    </Badge>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {formatBytes(Number(d.fileSizeBytes))}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Quick actions */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Quick actions
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {quickLinks.map((q) => (
            <Link
              key={q.href}
              href={q.href}
              className="group flex items-center justify-between rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <div className="flex items-center gap-3">
                <span className="text-lg">{q.icon}</span>
                <span className="text-sm font-medium">{q.label}</span>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
