/** @jest-environment node */
import { JSDOM } from 'jsdom'
import { bookmarkletFor } from './bookmarklet'
import { readCapturedPage } from '@/utils/captured-page'

const APP = 'https://feast.example.com'
const PAGE_URL = 'https://soup.example.com/tomato?utm_source=feed'

const RECIPE = {
  '@context': 'https://schema.org',
  '@type': 'Recipe',
  name: 'Tomato Soup',
  recipeIngredient: ['4 tomatoes'],
}

// A recipe page, with Node's streams and compression standing in for the
// browser's, which jsdom doesn't have
function pageWith(html: string, { compression = true } = {}) {
  const dom = new JSDOM(html, { url: PAGE_URL, runScripts: 'outside-only' })
  const { window } = dom
  // jsdom doesn't lay pages out, so its text stands in for what's shown
  Object.defineProperty(window.HTMLElement.prototype, 'innerText', {
    get: function (this: HTMLElement) {
      // eslint-disable-next-line unicorn/no-this-outside-of-class -- the element read
      return this.textContent
    },
  })
  const open = jest.fn().mockReturnValue({})
  const alert = jest.fn()
  Object.assign(window, {
    Blob,
    Response,
    CompressionStream: compression ? CompressionStream : undefined,
    open,
    alert,
  })
  return { window, open, alert }
}

// Clicks the bookmarklet in the bookmarks bar, running it on the page, and
// waits for it to open Feast Planner or say why it can't
async function click({ window, open, alert }: ReturnType<typeof pageWith>) {
  const code = decodeURIComponent(
    bookmarkletFor(APP).slice('javascript:'.length),
  )
  window.eval(code)
  const done = () => open.mock.calls.length + alert.mock.calls.length > 0
  for (let wait = 0; wait < 100 && !done(); wait++) {
    await new Promise(resolve => setTimeout(resolve, 10))
  }
}

// What the bookmarklet opened Feast Planner's /save page with
async function sent(open: jest.Mock) {
  const [link, target] = open.mock.calls[0] as [string, string]
  expect(target).toBe('_blank')
  expect(link.startsWith(`${APP}/save#`)).toBe(true)
  return readCapturedPage(link.slice(`${APP}/save#`.length))
}

describe('components/recipe/bookmarklet/bookmarklet', () => {
  it('is a link the bookmarks bar can run', () => {
    const link = bookmarkletFor(APP)

    expect(link).toMatch(/^javascript:\S+$/)
    expect(decodeURIComponent(link)).toContain(JSON.stringify(APP))
    // Run from the bookmarks bar, it doesn't replace the page with its result
    const { window } = pageWith('<title>Soup</title>')
    expect(window.eval(decodeURIComponent(link.slice(11)))).toBeUndefined()
  })

  it('opens Feast Planner with the page it’s on', async () => {
    const page = pageWith(`<html><head>
      <title>Tomato Soup | Soup Blog</title>
      <script type="application/ld+json">${JSON.stringify(RECIPE)}</script>
    </head><body><main>${'We make this every winter. '.repeat(30)}</main></body></html>`)

    await click(page)
    const captured = await sent(page.open)

    // Read as the extension reads pages, which tests the details
    expect(captured?.url).toBe(PAGE_URL)
    expect(captured?.html).toContain('<title>Tomato Soup | Soup Blog</title>')
    expect(captured?.html).toContain(JSON.stringify(RECIPE))
    expect(captured?.text).toContain('We make this every winter.')
  })

  it('says when the browser is too old to send the page', async () => {
    const page = pageWith('<title>Soup</title>', { compression: false })

    await click(page)

    expect(page.alert).toHaveBeenCalledWith(
      'Save to Feast Planner: this browser is too old. Update it and try again.',
    )
    expect(page.open).not.toHaveBeenCalled()
  })
})
