// Shared by the extension and the bookmarklet. Both functions run on the
// recipe page itself (the extension injects capturePage, the bookmarklet
// inlines both), so they use nothing from outside themselves.

/** Links longer than this don't open: browsers stop at about 2 MB. */
export const MAX_LINK = 2_000_000

/**
 * What Feast Planner's importer reads from the page it runs on: the title,
 * metadata and recipe markup, and the page's text for AI. Its limits keep
 * within the server's PAGE_LIMITS.
 *
 * @returns {{ v: 1, url: string, html: string, text: string }}
 */
export function capturePage() {
  const html = []
  const title = document.createElement('title')
  title.textContent = document.title.slice(0, 1000)
  html.push(title.outerHTML)

  const tags = document.querySelectorAll(
    'meta[content], link[rel~="canonical" i][href]',
  )
  html.push(
    ...[...tags]
      .map(tag => tag.outerHTML)
      .filter(tag => tag.length < 1000)
      .slice(0, 100),
  )

  // Only scripts that could hold the recipe, escaped so none ends early
  let size = 0
  for (const script of document.querySelectorAll('script[type*="ld+json" i]')) {
    const data = script.textContent ?? ''
    if (/recipe/i.test(data) && size + data.length < 600_000) {
      size += data.length
      const json = data.replaceAll(/<\/script/gi, String.raw`<\/script`)
      html.push(`<script type="application/ld+json">${json}</script>`)
    }
  }

  const scope = [...document.querySelectorAll('[itemscope][itemtype]')].find(
    item =>
      /schema\.org\/Recipe(\s|$)/i.test(item.getAttribute('itemtype') ?? ''),
  )
  if (scope) html.push(scope.outerHTML.slice(0, 200_000))

  // The text as shown, from the main content when there's enough of it
  /* eslint-disable unicorn/prefer-dom-node-text-content -- shown text only */
  const main = document.querySelector('main, article, [role="main"]')
  const mainText = main?.innerText ?? ''
  let text =
    mainText.trim().length > 500 ? mainText : (document.body?.innerText ?? '')
  /* eslint-enable unicorn/prefer-dom-node-text-content */
  if (text.length > 40_000) {
    text = `${text.slice(0, 10_000)}\n…\n${text.slice(-30_000)}`
  }

  return { v: 1, url: location.href, html: html.join('\n'), text }
}

/**
 * The link to Feast Planner's /save page with the page in it, zipped, after
 * the #, which browsers never send to a server.
 *
 * @param {string} app Feast Planner's address, such as https://feast.example.com
 * @param {ReturnType<typeof capturePage>} page
 * @returns {Promise<string>}
 */
export async function linkFor(app, page) {
  const zipped = new Blob([JSON.stringify(page)])
    .stream()
    .pipeThrough(new CompressionStream('gzip'))
  const bytes = new Uint8Array(await new Response(zipped).arrayBuffer())
  let binary = ''
  for (let start = 0; start < bytes.length; start += 32_768) {
    binary += String.fromCodePoint(...bytes.subarray(start, start + 32_768))
  }
  const data = btoa(binary)
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
  return `${app}/save#${data}`
}
