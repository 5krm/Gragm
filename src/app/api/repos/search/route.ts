import { NextRequest, NextResponse } from 'next/server'
import { searchExtensions } from '@/lib/repoCache'

export const dynamic = 'force-dynamic'

/** GET /api/repos/search?q=...&lang=en&repos=keiyoushi,yuzono&nsfw=0&limit=200
 *
 * Returns a flat list of matching extensions with their sources.
 */
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams
    const query = sp.get('q') ?? undefined
    const lang = sp.get('lang') ?? undefined
    const reposParam = sp.get('repos')
    const repoIds = reposParam ? reposParam.split(',').map((s) => s.trim()).filter(Boolean) : undefined
    const includeNsfw = sp.get('nsfw') === '1'
    const limit = Math.min(parseInt(sp.get('limit') ?? '200', 10) || 200, 500)

    const results = await searchExtensions({
      query,
      lang: lang && lang !== 'all' ? lang : undefined,
      repoIds,
      includeNsfw,
      limit,
    })

    return NextResponse.json({
      count: results.length,
      results,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Search failed', detail: err?.message },
      { status: 500 },
    )
  }
}
