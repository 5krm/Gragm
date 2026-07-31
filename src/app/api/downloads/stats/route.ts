import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET /api/downloads/stats — aggregate stats for footer display
export async function GET() {
  const rows = await db.download.findMany({
    select: {
      fileSizeBytes: true,
      imageCount: true,
      status: true,
    },
  })

  const totalDownloads = rows.length
  const totalPages = rows.reduce((s, r) => s + r.imageCount, 0)
  const totalSize = rows.reduce((s, r) => s + Number(r.fileSizeBytes), 0)

  return NextResponse.json({
    totalDownloads,
    totalPages,
    totalSize,
  })
}
