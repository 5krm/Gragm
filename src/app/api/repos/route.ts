import { NextResponse } from 'next/server'
import { getRepoSummaries, getRepoList } from '@/lib/repoCache'

export const dynamic = 'force-dynamic'
export const revalidate = 3600

/** GET /api/repos — list all repos with summary stats. */
export async function GET() {
  try {
    const [summaries, repos] = await Promise.all([
      getRepoSummaries(),
      Promise.resolve(getRepoList()),
    ])
    return NextResponse.json({ repos, summaries })
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Failed to load repos', detail: err?.message },
      { status: 500 },
    )
  }
}
