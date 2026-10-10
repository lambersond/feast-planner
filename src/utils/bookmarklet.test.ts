/** @jest-environment node */
import { JSDOM } from 'jsdom'
import { bookmarkletFor } from './bookmarklet'
import { readCapturedPage } from './captured-page'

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
// waits for it to open Feast Picker or say why it can't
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

// What the bookmarklet opened Feast Picker's /save page with
async function sent(open: jest.Mock) {
  const [link, target] = open.mock.calls[0] as [string, string]
  expect(target).toBe('_blank')
  expect(link.startsWith(`${APP}/save#`)).toBe(true)
  return readCapturedPage(link.slice(`${APP}/save#`.length))
}

describe('utils/bookmarklet', () => {
  it('is a link the bookmarks bar can run', () => {
    const link = bookmarkletFor(APP)

    expect(link).toMatch(/^javascript:\S+$/)
    expect(decodeURIComponent(link)).toContain(`const app = "${APP}";`)
    // Run from the bookmarks bar, it doesn't replace the page with its result
    const { window } = pageWith('<title>Soup</title>')
    expect(window.eval(decodeURIComponent(link.slice(11)))).toBeUndefined()
  })

  it('sends Feast Picker what the importer reads from the page', async () => {
    const page = pageWith(`<html><head>
      <title>Tomato Soup | Soup Blog</title>
      <meta property="og:image" content="https://soup.example.com/soup.jpg">
      <meta name="description" content="A winter soup.">
      <link rel="canonical" href="https://soup.example.com/tomato">
      <link rel="stylesheet" href="/site.css">
      <script type="application/ld+json">${JSON.stringify(RECIPE)}</script>
      <script type="application/ld+json">{"@type":"WebSite","name":"Soup Blog"}</script>
      <script>trackVisit()</script>
    </head><body>
      <nav>Home</nav>
      <main>
        <h1>Tomato Soup</h1>
        <p>${'We make this every winter. '.repeat(30)}</p>
        <div itemscope itemtype="https://schema.org/Recipe">
          <span itemprop="name">Tomato Soup</span>
        </div>
      </main>
    </body></html>`)

    await click(page)
    const captured = await sent(page.open)

    expect(captured?.url).toBe(PAGE_URL)
    expect(captured?.html).toContain('<title>Tomato Soup | Soup Blog</title>')
    expect(captured?.html).toContain(
      '<meta property="og:image" content="https://soup.example.com/soup.jpg">',
    )
    expect(captured?.html).toContain(
      '<meta name="description" content="A winter soup.">',
    )
    expect(captured?.html).toContain(
      '<link rel="canonical" href="https://soup.example.com/tomato">',
    )
    expect(captured?.html).toContain(
      `<script type="application/ld+json">${JSON.stringify(RECIPE)}</script>`,
    )
    expect(captured?.html).toContain('itemtype="https://schema.org/Recipe"')
    // Only what could hold the recipe
    expect(captured?.html).not.toContain('WebSite')
    expect(captured?.html).not.toContain('site.css')
    expect(captured?.html).not.toContain('trackVisit')
    expect(captured?.text).toContain('We make this every winter.')
    expect(captured?.text).not.toContain('Home')
  })

  it('keeps recipe markup that would end its script early', async () => {
    const tricky = { ...RECIPE, description: 'Not </script> here' }
    const page = pageWith(
      '<body><script type="application/ld+json"></script></body>',
    )
    // As a page's own scripts can fill it in
    const script = page.window.document.querySelector('script')
    if (script) script.textContent = JSON.stringify(tricky)

    await click(page)
    const captured = await sent(page.open)

    const json = new JSDOM(captured?.html).window.document.querySelector(
      'script[type="application/ld+json"]',
    )?.textContent
    expect(JSON.parse(json ?? '')).toEqual(tricky)
  })

  it('keeps the start and end of a long page’s text', async () => {
    const page = pageWith(
      `<body><p>${'Our story. '.repeat(5000)}</p><p>Ingredients: 4 tomatoes</p></body>`,
    )

    await click(page)
    const captured = await sent(page.open)

    expect(captured?.text?.length).toBeLessThan(40_010)
    expect(captured?.text?.startsWith('Our story.')).toBe(true)
    expect(captured?.text?.endsWith('Ingredients: 4 tomatoes')).toBe(true)
  })

  it('says when the browser is too old to send the page', async () => {
    const page = pageWith('<title>Soup</title>', { compression: false })

    await click(page)

    expect(page.alert).toHaveBeenCalledWith(
      'Save to Feast Picker: this browser is too old. Update it and try again.',
    )
    expect(page.open).not.toHaveBeenCalled()
  })
})
