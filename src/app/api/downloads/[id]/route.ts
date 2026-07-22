import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import fs from 'fs/promises'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// DELETE /api/downloads/[id] — delete a single download record + its PDF file
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const row = await db.download.findUnique({ where: { id } })
  if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  try {
    await fs.unlink(row.pdfPath)
  } catch {}
  await db.download.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
