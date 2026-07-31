/**
 * GET /api/repos/sites?lang=ar&health=1
 *
 * Returns the list of manga sites for a given language, deduped by baseUrl.
 * When `health=1`, includes a cached health-check status per site
 * (ok | cloudflare | dead). Health checks run server-side with a 1h cache.
 *
 * Response:
 *   { lang, sites: [{ name, baseUrl, lang, repo, nsfw, hasCloudflare, health? }] }
 */

import { NextResponse } from 'next/server'
import { getSitesForLanguage, batchHealth, type SiteEntry } from '@/lib/siteSearch'
import { languageName } from '@shared/repoSources'

export const dynamic = 'force-dynamic'
export const revalidate = 3600

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const lang = (searchParams.get('lang') || 'ar').toLowerCase()
  const wantHealth = searchParams.get('health') === '1'

  try {
    const sites = await getSitesForLanguage(lang)

    let payload: Array<SiteEntry & { health?: string }> = sites
    if (wantHealth && sites.length) {
      const healthMap = await batchHealth(sites)
      payload = sites.map((s) => ({
        ...s,
        health: healthMap.get(s.baseUrl)?.status ?? 'unknown',
      }))
    }

    return NextResponse.json({
      lang,
      langName: languageName(lang),
      count: payload.length,
      sites: payload,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Failed to load sites', detail: err?.message },
      { status: 500 },
    )
  }
}
