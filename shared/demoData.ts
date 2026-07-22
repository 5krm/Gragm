import type { MangaInfo } from '@shared/types'

/**
 * Sample manga used by "Demo Mode" so the full flow (parse → select → download)
 * can be exercised without depending on a live, Cloudflare-protected source.
 *
 * The chapter URLs point at picsum.photos placeholder images, which the
 * downloader will fetch and pack into a real PDF.
 */
export function getDemoManga(): MangaInfo {
  const base = 'https://picsum.photos/seed/manga'
  const chapters = Array.from({ length: 12 }, (_, i) => {
    const num = i + 1
    return {
      url: `https://picsum.photos/seed/demo-chapter-${num}/800/1200`,
      title: `Chapter ${num}`,
      number: num,
    }
  })
  return {
    title: 'Demo Manga — Sample Series',
    url: 'demo://demo-manga',
    site: 'demo.local',
    coverUrl: `${base}-cover/400/600`,
    chapters,
  }
}

/**
 * Build a list of placeholder page image URLs for a demo chapter.
 * These are real images served by picsum.photos, so the downloader
 * can actually fetch, validate and pack them into a PDF.
 */
export function getDemoChapterImages(chapterNumber: number, count = 6): string[] {
  return Array.from(
    { length: count },
    (_, i) =>
      `https://picsum.photos/seed/demo-${chapterNumber}-${i + 1}/800/1200`,
  )
}
