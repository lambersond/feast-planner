/** @jest-environment node */
import { JSDOM } from 'jsdom'
import { capturePage, linkFor } from './capture.js'
import { readCapturedPage } from '@/utils/captured-page'

const PAGE_URL = 'https://soup.example.com/tomato?utm_source=feed'

const RECIPE = {
  '@context': 'https://schema.org',
  '@type': 'Recipe',
  name: 'Tomato Soup',
  recipeIngredient: ['4 tomatoes'],
}

// Reads a page as the extension does: the function runs on the page on its
// own, with nothing but the page around it
function capture(html: string, prepare?: (document: Document) => void) {
  const { window } = new JSDOM(html, {
    url: PAGE_URL,
    runScripts: 'outside-only',
  })
  // jsdom doesn't lay pages out, so its text stands in for what's shown
  Object.defineProperty(window.HTMLElement.prototype, 'innerText', {
    get: function (this: HTMLElement) {
      // eslint-disable-next-line unicorn/no-this-outside-of-class -- the element read
      return this.textContent
    },
  })
  prepare?.(window.document)
  return window.eval(`(${capturePage.toString()})()`) as ReturnType<
    typeof capturePage
  >
}

describe('extension/capture', () => {
  it('reads what the importer needs from the page', () => {
    const page = capture(`<html><head>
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

    expect(page.v).toBe(1)
    expect(page.url).toBe(PAGE_URL)
    expect(page.html).toContain('<title>Tomato Soup | Soup Blog</title>')
    expect(page.html).toContain(
      '<meta property="og:image" content="https://soup.example.com/soup.jpg">',
    )
    expect(page.html).toContain(
      '<meta name="description" content="A winter soup.">',
    )
    expect(page.html).toContain(
      '<link rel="canonical" href="https://soup.example.com/tomato">',
    )
    expect(page.html).toContain(
      `<script type="application/ld+json">${JSON.stringify(RECIPE)}</script>`,
    )
    expect(page.html).toContain('itemtype="https://schema.org/Recipe"')
    // Only what could hold the recipe
    expect(page.html).not.toContain('WebSite')
    expect(page.html).not.toContain('site.css')
    expect(page.html).not.toContain('trackVisit')
    expect(page.text).toContain('We make this every winter.')
    expect(page.text).not.toContain('Home')
  })

  it('reads the whole page’s text when its main part is short', () => {
    const page = capture(
      '<body><main><p>Photo gallery</p></main><p>Ingredients: 4 tomatoes</p></body>',
    )

    expect(page.text).toContain('Photo gallery')
    expect(page.text).toContain('Ingredients: 4 tomatoes')
  })

  it('keeps recipe markup that would end its script early', () => {
    const tricky = { ...RECIPE, description: 'Not </script> here' }
    const page = capture(
      '<body><script type="application/ld+json"></script></body>',
      // As a page's own scripts can fill it in
      document => {
        const script = document.querySelector('script')
        if (script) script.textContent = JSON.stringify(tricky)
      },
    )

    const json = new JSDOM(page.html).window.document.querySelector(
      'script[type="application/ld+json"]',
    )?.textContent
    expect(JSON.parse(json ?? '')).toEqual(tricky)
  })

  it('leaves out recipe markup too big to send', () => {
    const huge = { ...RECIPE, description: 'x'.repeat(700_000) }
    const page = capture(
      `<body><script type="application/ld+json">${JSON.stringify(huge)}</script></body>`,
    )

    expect(page.html).not.toContain('ld+json')
  })

  it('keeps the start and end of a long page’s text', () => {
    const page = capture(
      `<body><p>${'Our story. '.repeat(5000)}</p><p>Ingredients: 4 tomatoes</p></body>`,
    )

    expect(page.text.length).toBeLessThan(40_010)
    expect(page.text.startsWith('Our story.')).toBe(true)
    expect(page.text.endsWith('Ingredients: 4 tomatoes')).toBe(true)
  })

  it('links to Feast Planner’s /save page with the page zipped in it', async () => {
    const page = {
      v: 1 as const,
      url: PAGE_URL,
      html: '<title>Tomato Soup</title>',
      text: 'Tomato soup — serves 4 🍅',
    }

    const link = await linkFor('https://feast.example.com', page)

    const [address, data] = link.split('#')
    expect(address).toBe('https://feast.example.com/save')
    // Safe in a link as it is
    expect(data).toMatch(/^[\w-]+$/)
    await expect(readCapturedPage(data)).resolves.toEqual({
      url: page.url,
      html: page.html,
      text: page.text,
    })
  })
})
