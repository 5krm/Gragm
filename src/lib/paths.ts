import path from 'path'

// Root directory where generated PDFs are stored.
export const DOWNLOAD_DIR = path.resolve(process.cwd(), 'download')

export function safeFileName(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 120)
    .trim()
}
