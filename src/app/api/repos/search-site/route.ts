/**
 * POST /api/repos/search-site
 *   { baseUrl: string, query: string }
 *
 * Searches a specific manga site for manga by title.
 * Tries Madara AJAX JSON search first, falls back to HTML scraping.
 *
 * Response:
 *   { baseUrl, query, method, results: [{ title, url }] }
 */

import { NextResponse } from 'next/server'
import { searchMangaOnSite } from '@/lib/siteSearch'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const baseUrl = String(body?.baseUrl || '').trim()
  const query = String(body?.query || '').trim()

  if (!baseUrl) {
    return NextResponse.json({ error: 'baseUrl is required' }, { status: 400 })
  }
  if (!query) {
    return NextResponse.json({ error: 'query is required' }, { status: 400 })
  }
  if (!/^https?:\/\//i.test(baseUrl)) {
    return NextResponse.json({ error: 'baseUrl must start with http(s)://' }, { status: 400 })
  }
  if (query.length > 120) {
    return NextResponse.json({ error: 'query too long (max 120 chars)' }, { status: 400 })
  }

  try {
    const { results, method } = await searchMangaOnSite(baseUrl, query)
    return NextResponse.json({
      baseUrl,
      query,
      method,
      count: results.length,
      results,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Search failed', detail: err?.message },
      { status: 502 },
    )
  }
}
