import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * POST /api/manga/search
 * Search MangaDex by title and return a list of manga with cover art.
 * Body: { query: string, limit?: number }
 */
export async function POST(req: Request) {
  let body: any = {}
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const query: string | undefined = body?.query
  const limit: number = Math.min(body?.limit ?? 10, 25)
  if (!query || !query.trim()) {
    return NextResponse.json({ error: 'Search query is required.' }, { status: 400 })
  }

  const MANGADEX_API = 'https://api.mangadex.org'

  try {
    // Search MangaDex manga by title
    const searchUrl =
      `${MANGADEX_API}/manga?limit=${limit}&title=${encodeURIComponent(query.trim())}` +
      `&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica` +
      `&order[relevance]=desc`

    const res = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'application/json',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
    })

    if (res.status === 429) {
      return NextResponse.json(
        { error: 'MangaDex rate limit hit. Wait a few seconds and try again.', kind: 'rate_limited' },
        { status: 429 },
      )
    }
    if (!res.ok) {
      return NextResponse.json(
        { error: `MangaDex API returned HTTP ${res.status}.`, kind: 'http_error' },
        { status: 502 },
      )
    }

    const json = await res.json()
    if (json?.result !== 'ok' || !Array.isArray(json?.data)) {
      return NextResponse.json({ results: [] })
    }

    // Parse results into a compact format for the frontend
    const results = json.data.map((manga: any) => {
      const attrs = manga?.attributes || {}
      const id = manga?.id || ''

      // Pick best title
      const titleObj = attrs.title || {}
      const title =
        titleObj.en || titleObj['en-US'] || titleObj.ja || titleObj.jp || titleObj.ro ||
        Object.values(titleObj)[0] || 'Untitled'

      // Description
      const descObj = attrs.description || {}
      const description =
        (descObj.en || descObj['en-US'] || Object.values(descObj)[0] || '').slice(0, 200)

      // Cover art
      let coverUrl: string | null = null
      const coverRel = (manga?.relationships || []).find((r: any) => r?.type === 'cover_art')
      if (coverRel?.attributes?.fileName) {
        coverUrl = `https://uploads.mangadex.org/covers/${id}/${coverRel.attributes.fileName}.256.jpg`
      }

      // Tags — MangaDex tags can be 'genre' or 'theme' type
      const tags = (attrs.tags || [])
        .map((t: any) => {
          const n = t?.attributes?.name || {}
          const name = n.en || n['en-US'] || Object.values(n)[0] || ''
          return name
        })
        .filter(Boolean)
        .slice(0, 5)

      // Status
      const status = attrs.status || 'unknown'

      // Chapter count (from lastVolume / lastChapter attributes)
      const lastChapter = attrs.lastChapter || '?'

      // Year
      const year = attrs.year || null

      // Construct the MangaDex title URL
      const url = `https://mangadex.org/title/${id}`

      return {
        id,
        title,
        description,
        coverUrl,
        tags,
        status,
        lastChapter,
        year,
        url,
      }
    })

    return NextResponse.json({ results })
  } catch (e: any) {
    return NextResponse.json(
      { error: 'Search failed', kind: 'network', detail: e?.message || String(e) },
      { status: 502 },
    )
  }
}
