import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// In dev, drop the cached client if the module hot-reloads so we always get a
// fresh connection that sees the latest DB state (the downloader service writes
// to the same SQLite file from a separate process).
if (process.env.NODE_ENV !== 'production' && globalForPrisma.prisma) {
  try {
    void globalForPrisma.prisma.$disconnect()
  } catch {}
  globalForPrisma.prisma = undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['error', 'warn'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db