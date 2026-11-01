import { siteOf } from './source-site'

describe('components/recipe/utils/source-site', () => {
  it.each([
    ['https://www.example.com/cornbread', 'example.com'],
    ['https://cooking.example.com/soup?ref=home', 'cooking.example.com'],
    // An address that can't be read is shown as it is
    ['example.com/cornbread', 'example.com/cornbread'],
  ])('names the site of %s as %s', (url, site) => {
    expect(siteOf(url)).toBe(site)
  })
})
