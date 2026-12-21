import { unzipText } from './zipped-text'
import type { CapturedPage } from './types'

// Well past what the bookmarklet sends, so a crafted link can't unzip into
// more than the browser can hold
const MAX_BYTES = 4_000_000

function isWebPage(url: unknown) {
  if (typeof url !== 'string') return false
  try {
    const { protocol } = new URL(url)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

function pageOf(value: unknown): CapturedPage | undefined {
  if (typeof value !== 'object' || value === null) return
  const { v, url, html, text } = value as Record<string, unknown>
  if (v !== 1 || !isWebPage(url) || typeof html !== 'string') return
  if (text !== undefined && typeof text !== 'string') return
  return { url: url as string, html, text }
}

/**
 * Reads the page the bookmarklet sent in a link, or undefined when the link
 * doesn't hold one.
 */
export async function readCapturedPage(
  data: string,
): Promise<CapturedPage | undefined> {
  try {
    return pageOf(JSON.parse(await unzipText(data, MAX_BYTES)))
  } catch {
    return undefined
  }
}
