/** @jest-environment node */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { metadata } from './layout'
import manifest from './manifest'

// The layout's own parts aren't what's tested here
jest.mock('./providers', () => ({ Providers: () => {} }))
jest.mock('@/components/responsive-app-bar', () => ({
  ResponsiveAppBar: () => {},
  TabBar: () => {},
}))
jest.mock('@/components/save-anywhere', () => ({ SaveAnywhereFab: () => {} }))

const publicFile = (src: string) => path.resolve('public', `.${src}`)

const imageOf = (src: string) => sharp(publicFile(src))

// A dark token's value in globals.css, which the app is drawn in
function darkToken(name: string) {
  const css = readFileSync(path.resolve('src/app/globals.css'), 'utf8')
  const dark = css.slice(css.indexOf('.dark {'))
  return new RegExp(String.raw`--color-${name}:\s*(#[\da-f]{6})`, 'i').exec(
    dark,
  )?.[1]
}

describe('app/manifest', () => {
  it('installs as Feast Planner, opening on the home page in its own window', () => {
    expect(manifest()).toMatchObject({
      name: 'Feast Planner',
      ['short_name']: 'Feast Planner',
      ['start_url']: '/',
      display: 'standalone',
    })
  })

  it('opens in the app’s own colours', () => {
    const { background_color: background, theme_color: theme } = manifest()

    expect(background).toBe(darkToken('page'))
    expect(theme).toBe(darkToken('appbar'))
  })

  it('has icons at 192 and 512, and one Android can cut to its own shape', () => {
    expect(
      manifest().icons?.map(({ sizes, purpose }) => `${sizes} ${purpose}`),
    ).toEqual(['192x192 any', '512x512 any', '512x512 maskable'])
  })

  it('has every icon it names, at its size', async () => {
    for (const icon of manifest().icons ?? []) {
      const { width, height, format } = await imageOf(icon.src).metadata()

      expect(`${width}x${height}`).toBe(icon.sizes)
      expect(`image/${format}`).toBe(icon.type)
    }
  })

  it('fills the whole of the icon Android cuts, so no corner shows through', async () => {
    const maskable = manifest().icons?.find(
      ({ purpose }) => purpose === 'maskable',
    )
    const { isOpaque } = await imageOf(maskable!.src).stats()

    expect(isOpaque).toBe(true)
  })

  it('installs on an iPhone with its name and an icon that isn’t see-through', async () => {
    expect(metadata.appleWebApp).toEqual({
      capable: true,
      title: 'Feast Planner',
    })
    const apple = (metadata.icons as { apple: { url: string; sizes: string } })
      .apple
    const icon = imageOf(apple.url)
    const { width, height } = await icon.metadata()
    const { isOpaque } = await icon.stats()

    expect(apple.sizes).toBe('180x180')
    expect(`${width}x${height}`).toBe('180x180')
    expect(isOpaque).toBe(true)
  })

  it('has the icon and badge notifications show', async () => {
    const icon = await imageOf('/icons/icon-192.png').metadata()
    const badge = await imageOf('/icons/badge-72.png').metadata()

    expect(icon.width).toBe(192)
    expect([badge.width, badge.height]).toEqual([72, 72])
    // Android draws a badge from its opacity alone
    expect(badge.hasAlpha).toBe(true)
  })
})
