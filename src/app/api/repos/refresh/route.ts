import { NextResponse } from 'next/server'
import { refreshRepos, getRepoSummaries } from '@/lib/repoCache'

export const dynamic = 'force-dynamic'

/** POST /api/repos/refresh — clear cache and return fresh summaries. */
export async function POST() {
  try {
    refreshRepos()
    const summaries = await getRepoSummaries()
    return NextResponse.json({ ok: true, summaries })
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Refresh failed', detail: err?.message },
      { status: 500 },
    )
  }
}
