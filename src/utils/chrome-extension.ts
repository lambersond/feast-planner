/**
 * The extension's Chrome Web Store page, once it's published. Until then,
 * people are offered the bookmarklet.
 */
export function chromeExtensionUrl() {
  return process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL?.trim() || undefined
}

type UserAgentData = { brands?: { brand: string }[]; mobile?: boolean }

/**
 * Whether this browser can add extensions from the Chrome Web Store: Chrome,
 * Edge and the others built on Chromium, on a computer.
 */
export function canAddChromeExtension() {
  const data = (globalThis.navigator as { userAgentData?: UserAgentData })
    ?.userAgentData
  return Boolean(
    data &&
    !data.mobile &&
    data.brands?.some(({ brand }) => brand === 'Chromium'),
  )
}
