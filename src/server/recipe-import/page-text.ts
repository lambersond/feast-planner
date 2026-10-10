import { load } from 'cheerio'

// Parts of a page that are never the recipe
const NOISE = [
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'iframe',
  'canvas',
  'nav',
  'aside',
  'form',
  'button',
  '[hidden]',
  '[aria-hidden="true"]',
  '[id*="comment"]',
  '[class*="comment"]',
].join(', ')

const BLOCKS = [
  'address',
  'article',
  'blockquote',
  'dd',
  'div',
  'dt',
  'figcaption',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'li',
  'p',
  'pre',
  'section',
  'tr',
].join(', ')

// Pages with less main content than this are read whole
const MIN_MAIN_CONTENT = 500

/**
 * A page's readable text for AI to read: one block per line, list items
 * marked, and no menus, scripts or comments. Long pages keep their start and
 * their end, where blogs put the recipe card.
 */
export function pageText(html: string, maxLength = 40_000) {
  const $ = load(html)
  $(NOISE).remove()
  // The site's own header and footer, but not an article's
  $('header, footer')
    .filter((_, element) => $(element).closest('main, article').length === 0)
    .remove()

  const main = $('main, article, [role="main"]').first()
  const content =
    main.text().trim().length > MIN_MAIN_CONTENT ? main : $('body')
  content.find('br').replaceWith('\n')
  content.find('li').prepend('- ')
  $(BLOCKS, content).append('\n')

  const text = content
    .text()
    .split('\n')
    .map(line => line.replaceAll(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
  return fitText(text, maxLength)
}

/**
 * Text cut to `maxLength`, keeping its start and its end, where blogs put
 * the recipe card.
 */
export function fitText(text: string, maxLength = 40_000) {
  if (text.length <= maxLength) return text

  const start = Math.floor(maxLength / 4)
  return `${text.slice(0, start)}\n…\n${text.slice(text.length - (maxLength - start))}`
}
