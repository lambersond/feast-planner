/** A recipe page as the bookmarklet read it in someone's browser. */
export type CapturedPage = { url: string; html: string; text?: string }

// Well past what the bookmarklet sends, so a crafted link can't unzip into
// more than the browser can hold
const MAX_BYTES = 4_000_000

function bytesOf(data: string) {
  const binary = atob(data.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, char => char.codePointAt(0) ?? 0)
}

async function unzip(bytes: Uint8Array<ArrayBuffer>) {
  const reader = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'))
    .getReader()
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()

    size += value.byteLength
    if (size > MAX_BYTES) {
      await reader.cancel()
      throw new Error('The page is too big to read')
    }
    text += decoder.decode(value, { stream: true })
  }
}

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
    return pageOf(JSON.parse(await unzip(bytesOf(data))))
  } catch {
    return undefined
  }
}
