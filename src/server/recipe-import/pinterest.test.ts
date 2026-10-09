/** @jest-environment node */
import { findPinSourceUrl, isPinterestUrl } from './pinterest'

describe('server/recipe-import/pinterest', () => {
  it.each([
    'https://www.pinterest.com/pin/123/',
    'https://pinterest.co.uk/pin/123/',
    'https://www.pinterest.com.au/pin/123/',
    'https://pin.it/abc123',
  ])('recognizes %s', url => {
    expect(isPinterestUrl(new URL(url))).toBe(true)
  })

  it.each(['https://example.com/pinterest', 'https://notpinterest.com/'])(
    'does not mistake %s for Pinterest',
    url => {
      expect(isPinterestUrl(new URL(url))).toBe(false)
    },
  )

  it("finds the pin's outbound link in embedded page data", () => {
    const data = {
      props: {
        initialReduxState: {
          pins: {
            '123': {
              link: 'https://www.pinterest.com/pin/123/',
              domain: 'cooking.example.com',
              // eslint-disable-next-line camelcase -- Pinterest's field name
              rich_summary: { url: 'https://cooking.example.com/soup' },
            },
            '124': { link: 'https://cooking.example.com/soup/' },
          },
        },
      },
    }
    const html = `<script id="__PWS_INITIAL_PROPS__" type="application/json">${JSON.stringify(data)}</script>`

    expect(findPinSourceUrl(html)).toBe('https://cooking.example.com/soup/')
  })

  it('falls back to escaped links in inline scripts', () => {
    const html = String.raw`<script>window.x = {"link":"https:\/\/cooking.example.com/stew"}</script>`

    expect(findPinSourceUrl(html)).toBe('https://cooking.example.com/stew')
  })

  it('reads og:see_also', () => {
    const html =
      '<meta property="og:see_also" content="https://cooking.example.com/pie">'

    expect(findPinSourceUrl(html)).toBe('https://cooking.example.com/pie')
  })

  it('returns undefined when the pin has no outbound link', () => {
    expect(findPinSourceUrl('<p>No link here</p>')).toBeUndefined()
  })
})
