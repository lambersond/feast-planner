// Text zipped with gzip and written in base64url, so it fits in a link. The
// gzip checksum makes a link that was miscopied fail to unzip, rather than
// read as something else

function base64UrlOf(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCodePoint(byte)
  return btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}

function bytesOf(data: string) {
  const binary = atob(data.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, char => char.codePointAt(0) ?? 0)
}

/** Text zipped and written for a link, in base64url without padding. */
export async function zipText(text: string): Promise<string> {
  const zipped = new Blob([text])
    .stream()
    .pipeThrough(new CompressionStream('gzip'))
  return base64UrlOf(new Uint8Array(await new Response(zipped).arrayBuffer()))
}

/**
 * The text that `zipText` wrote. Throws when the data isn't zipped text, or
 * unzips to more than `maxBytes`, so a crafted link can't unzip into more
 * than the browser can hold.
 */
export async function unzipText(
  data: string,
  maxBytes: number,
): Promise<string> {
  const reader = new Blob([bytesOf(data)])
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
    if (size > maxBytes) {
      await reader.cancel()
      throw new Error('The text is too big to unzip')
    }
    text += decoder.decode(value, { stream: true })
  }
}
