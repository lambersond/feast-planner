/** @jest-environment node */
import { gzipSync } from 'node:zlib'
import { readCapturedPage } from './captured-page'

// Zipped and encoded for a link, as the bookmarklet does
const encode = (value: unknown) =>
  gzipSync(typeof value === 'string' ? value : JSON.stringify(value)).toString(
    'base64url',
  )

const page = {
  v: 1,
  url: 'https://soup.example.com/tomato',
  html: '<title>Tomato Soup</title>',
  text: 'Tomato Soup — serves 4 🍅',
}

describe('utils/captured-page', () => {
  it('reads the page in a link', async () => {
    await expect(readCapturedPage(encode(page))).resolves.toEqual({
      url: page.url,
      html: page.html,
      text: page.text,
    })
  })

  it('reads a page without its text', async () => {
    await expect(
      readCapturedPage(encode({ ...page, text: undefined })),
    ).resolves.toEqual({ url: page.url, html: page.html, text: undefined })
  })

  it.each([
    ['isn’t encoded', '%%%'],
    ['isn’t zipped', Buffer.from(JSON.stringify(page)).toString('base64url')],
    ['isn’t JSON', encode('not json')],
    ['is from another version', encode({ ...page, v: 2 })],
    ['isn’t from a web page', encode({ ...page, url: 'file:///soup.html' })],
    ['has no address', encode({ ...page, url: undefined })],
    ['has no markup', encode({ ...page, html: undefined })],
    ['has text that isn’t text', encode({ ...page, text: 5 })],
    ['isn’t a page', encode([page])],
  ])('reads nothing from a link that %s', async (_, data) => {
    await expect(readCapturedPage(data)).resolves.toBeUndefined()
  })

  it('stops reading a page that unzips too big', async () => {
    const huge = encode({ ...page, text: ' '.repeat(5_000_000) })

    await expect(readCapturedPage(huge)).resolves.toBeUndefined()
  })
})
