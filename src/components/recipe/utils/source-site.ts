/**
 * The site a recipe came from, as its address names it, without "www.". An
 * address that can't be read is shown as it is.
 */
export function siteOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
