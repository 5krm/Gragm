import { NextResponse } from 'next/server'
import { getAllSettings } from '@/lib/admin/settings'
import { db } from '@/lib/db'
import { SETTING_KEYS, type PublicSiteConfig } from '@/lib/admin/types'
import { REPOS } from '@/lib/repoCache'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/site-config — public site configuration (no auth required).
// Returns site name/logo/header/footer + active ads/languages/repos.
// This is read by the public site header/footer/hero on every load.
export async function GET() {
  const s = await getAllSettings()

  const [providers, ads, langs, repos] = await Promise.all([
    db.adProvider.findMany({
      where: { isActive: true },
      select: { id: true, name: true, type: true, scriptUrl: true, headScript: true, clientId: true },
    }),
    db.ad.findMany({
      where: { isActive: true },
      select: { id: true, name: true, content: true, placement: true, position: true, providerId: true, startsAt: true, endsAt: true },
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
    }),
    db.languageConfig.findMany({
      where: { isActive: true },
      select: { code: true, name: true, flag: true },
      orderBy: { name: 'asc' },
    }),
    db.repoConfig.findMany({
      where: { isActive: true },
      select: { id: true, name: true, indexUrl: true, language: true },
      orderBy: { name: 'asc' },
    }),
  ])

  // Filter out ads whose scheduling window isn't currently active.
  const now = Date.now()
  const liveAds = ads.filter((a) => {
    if (a.startsAt && a.startsAt.getTime() > now) return false
    if (a.endsAt && a.endsAt.getTime() < now) return false
    return true
  })

  // Group ads by placement
  const adsByPlacement: PublicSiteConfig['ads'] = {}
  for (const a of liveAds) {
    const list = adsByPlacement[a.placement] ?? []
    list.push({ id: a.id, name: a.name, content: a.content, providerId: a.providerId })
    adsByPlacement[a.placement] = list
  }

  // Fall back to built-in default repos if the admin hasn't configured any.
  const repoList = repos.length > 0
    ? repos.map((r) => ({ id: r.id, name: r.name, indexUrl: r.indexUrl, language: r.language }))
    : REPOS.map((r) => ({ id: r.id, name: r.name, indexUrl: r.indexUrl, language: 'all' }))

  const config: PublicSiteConfig = {
    siteName: s[SETTING_KEYS.siteName] || 'MangaGrabber',
    siteTagline: s[SETTING_KEYS.siteTagline] || '',
    logoUrl: s[SETTING_KEYS.logoUrl] || '',
    iconUrl: s[SETTING_KEYS.iconUrl] || '',
    faviconUrl: s[SETTING_KEYS.faviconUrl] || '',
    headerHtml: s[SETTING_KEYS.headerHtml] || '',
    footerHtml: s[SETTING_KEYS.footerHtml] || '',
    footerCopyright: s[SETTING_KEYS.footerCopyright] || '',
    announcement: s[SETTING_KEYS.announcement] || '',
    announcementActive: s[SETTING_KEYS.announcementActive] === 'true',
    heroTitle: s[SETTING_KEYS.homepageHeroTitle] || '',
    heroSubtitle: s[SETTING_KEYS.homepageHeroSubtitle] || '',
    heroActive: s[SETTING_KEYS.homepageHeroActive] !== 'false',
    customHeadScript: s[SETTING_KEYS.customHeadScript] || '',
    customBodyScript: s[SETTING_KEYS.customBodyScript] || '',
    defaultLanguage: s[SETTING_KEYS.defaultLanguage] || 'all',
    maintenanceMode: s[SETTING_KEYS.maintenanceMode] === 'true',
    adProviders: providers,
    ads: adsByPlacement,
    languages: langs,
    repos: repoList,
  }

  return NextResponse.json(config, {
    headers: { 'cache-control': 'no-store' },
  })
}
