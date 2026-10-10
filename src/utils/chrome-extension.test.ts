import { canAddChromeExtension, chromeExtensionUrl } from './chrome-extension'

function browser(userAgentData?: unknown) {
  Object.defineProperty(navigator, 'userAgentData', {
    configurable: true,
    value: userAgentData,
  })
}

afterEach(() => {
  delete (navigator as { userAgentData?: unknown }).userAgentData
  delete process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL
})

describe('utils/chrome-extension', () => {
  it.each([
    [
      'Chrome',
      { brands: [{ brand: 'Google Chrome' }, { brand: 'Chromium' }] },
      true,
    ],
    [
      'Edge',
      { brands: [{ brand: 'Microsoft Edge' }, { brand: 'Chromium' }] },
      true,
    ],
    [
      'Chrome on a phone',
      { brands: [{ brand: 'Chromium' }], mobile: true },
      false,
    ],
    ['Firefox and Safari, which don’t say', undefined, false],
    ['another browser', { brands: [{ brand: 'Other' }] }, false],
  ])('knows whether %s can add the extension', (_, data, canAdd) => {
    browser(data)

    expect(canAddChromeExtension()).toBe(canAdd)
  })

  it('has the extension’s page once it’s published', () => {
    expect(chromeExtensionUrl()).toBeUndefined()

    process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL = ' '
    expect(chromeExtensionUrl()).toBeUndefined()

    process.env.NEXT_PUBLIC_CHROME_EXTENSION_URL =
      'https://chromewebstore.google.com/detail/abc'
    expect(chromeExtensionUrl()).toBe(
      'https://chromewebstore.google.com/detail/abc',
    )
  })
})
