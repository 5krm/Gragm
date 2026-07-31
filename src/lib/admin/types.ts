/**
 * Admin / site-config shared types.
 *
 * These types are used by both the admin API routes and the admin UI pages.
 * Keep them framework-agnostic (no 'use server' / 'use client' here).
 */

export type AdProviderType =
  | 'adsense'
  | 'adsterra'
  | 'propellerads'
  | 'medianet'
  | 'custom'

export interface AdProviderRow {
  id: string
  name: string
  type: string
  scriptUrl: string | null
  headScript: string | null
  clientId: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type AdPlacement =
  | 'header'
  | 'footer'
  | 'sidebar'
  | 'home-top'
  | 'home-bottom'
  | 'inline'
  | 'popup'

export interface AdRow {
  id: string
  name: string
  providerId: string | null
  providerName?: string | null
  placement: string
  position: number
  content: string
  isActive: boolean
  startsAt: string | null
  endsAt: string | null
  impressions: number
  clicks: number
  createdAt: string
  updatedAt: string
}

export interface RepoConfigRow {
  id: string
  name: string
  indexUrl: string
  language: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface LanguageConfigRow {
  id: string
  code: string
  name: string
  flag: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

/** All known site-config keys with their default values. */
export const SETTING_KEYS = {
  siteName: 'site.name',
  siteTagline: 'site.tagline',
  logoUrl: 'site.logoUrl',
  iconUrl: 'site.iconUrl',
  faviconUrl: 'site.faviconUrl',
  headerHtml: 'site.headerHtml',
  footerHtml: 'site.footerHtml',
  footerCopyright: 'site.footerCopyright',
  primaryColor: 'site.primaryColor',
  announcement: 'site.announcement',
  announcementActive: 'site.announcementActive',
  homepageHeroTitle: 'site.heroTitle',
  homepageHeroSubtitle: 'site.heroSubtitle',
  homepageHeroActive: 'site.heroActive',
  customHeadScript: 'site.customHeadScript',
  customBodyScript: 'site.customBodyScript',
  defaultLanguage: 'site.defaultLanguage',
  maintenanceMode: 'site.maintenanceMode',
  adminUsername: 'admin.username',
} as const

export type SettingKey = (typeof SETTING_KEYS)[keyof typeof SETTING_KEYS]

export const DEFAULT_SETTINGS: Record<string, string> = {
  [SETTING_KEYS.siteName]: 'MangaGrabber',
  [SETTING_KEYS.siteTagline]: 'Hybrid Fast Manga Downloader',
  [SETTING_KEYS.logoUrl]: '',
  [SETTING_KEYS.iconUrl]: '',
  [SETTING_KEYS.faviconUrl]: '',
  [SETTING_KEYS.headerHtml]: '',
  [SETTING_KEYS.footerHtml]: '',
  [SETTING_KEYS.footerCopyright]:
    'Personal use only — respect each site\u2019s Terms of Service. Built with Next.js · TypeScript · Tailwind CSS.',
  [SETTING_KEYS.primaryColor]: '',
  [SETTING_KEYS.announcement]: '',
  [SETTING_KEYS.announcementActive]: 'false',
  [SETTING_KEYS.homepageHeroTitle]: 'Grab any manga, in any language',
  [SETTING_KEYS.homepageHeroSubtitle]:
    'Paste a URL or search MangaDex. Pick chapters. Get PDFs in seconds.',
  [SETTING_KEYS.homepageHeroActive]: 'true',
  [SETTING_KEYS.customHeadScript]: '',
  [SETTING_KEYS.customBodyScript]: '',
  [SETTING_KEYS.defaultLanguage]: 'all',
  [SETTING_KEYS.maintenanceMode]: 'false',
}

/** Public-facing site config returned by /api/site-config (no auth). */
export interface PublicSiteConfig {
  siteName: string
  siteTagline: string
  logoUrl: string
  iconUrl: string
  faviconUrl: string
  headerHtml: string
  footerHtml: string
  footerCopyright: string
  announcement: string
  announcementActive: boolean
  heroTitle: string
  heroSubtitle: string
  heroActive: boolean
  customHeadScript: string
  customBodyScript: string
  defaultLanguage: string
  maintenanceMode: boolean
  /** Active ad providers (scriptUrl + headScript to inject). */
  adProviders: Array<{
    id: string
    name: string
    type: string
    scriptUrl: string | null
    headScript: string | null
    clientId: string | null
  }>
  /** Active ad units grouped by placement. */
  ads: Record<string, Array<{ id: string; name: string; content: string; providerId: string | null }>>
  /** Active languages available in the public picker. */
  languages: Array<{ code: string; name: string; flag: string | null }>
  /** Active repos available in the public browser. */
  repos: Array<{ id: string; name: string; indexUrl: string; language: string }>
}

export interface AdminStats {
  downloads: number
  pages: number
  sizeBytes: number
  manga: number
  ads: number
  activeAds: number
  adProviders: number
  activeAdProviders: number
  repos: number
  activeRepos: number
  languages: number
  activeLanguages: number
  recentDownloads: Array<{
    id: string
    mangaTitle: string
    chapterTitle: string
    status: string
    format: string
    fileSizeBytes: string
    createdAt: string
  }>
}
