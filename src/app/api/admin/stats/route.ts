import { NextResponse } from 'next/server'
import { getCurrentAdmin } from '@/lib/admin/auth'
import { db } from '@/lib/db'
import type { AdminStats } from '@/lib/admin/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/admin/stats — dashboard aggregate stats
export async function GET() {
  const admin = await getCurrentAdmin()
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [
    downloads,
    manga,
    ads,
    activeAds,
    adProviders,
    activeAdProviders,
    repos,
    activeRepos,
    languages,
    activeLanguages,
    recent,
  ] = await Promise.all([
    db.download.count(),
    db.manga.count(),
    db.ad.count(),
    db.ad.count({ where: { isActive: true } }),
    db.adProvider.count(),
    db.adProvider.count({ where: { isActive: true } }),
    db.repoConfig.count(),
    db.repoConfig.count({ where: { isActive: true } }),
    db.languageConfig.count(),
    db.languageConfig.count({ where: { isActive: true } }),
    db.download.findMany({
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: {
        id: true,
        mangaTitle: true,
        chapterTitle: true,
        status: true,
        format: true,
        fileSizeBytes: true,
        createdAt: true,
      },
    }),
  ])

  // Total pages + size (sum across all downloads)
  const agg = await db.download.aggregate({
    _sum: { imageCount: true, fileSizeBytes: true },
  })

  const stats: AdminStats = {
    downloads,
    pages: agg._sum.imageCount ?? 0,
    sizeBytes: Number(agg._sum.fileSizeBytes ?? 0),
    manga,
    ads,
    activeAds,
    adProviders,
    activeAdProviders,
    repos,
    activeRepos,
    languages,
    activeLanguages,
    recentDownloads: recent.map((r) => ({
      id: r.id,
      mangaTitle: r.mangaTitle,
      chapterTitle: r.chapterTitle,
      status: r.status,
      format: r.format,
      fileSizeBytes: r.fileSizeBytes.toString(),
      createdAt: r.createdAt.toISOString(),
    })),
  }

  return NextResponse.json(stats)
}
