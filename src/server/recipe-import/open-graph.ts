import { absoluteHttpUrl, cleanText } from './text'
import type { ExtractedRecipe } from './types'
import type { CheerioAPI } from 'cheerio'

/** Page-level metadata used when a page has no recipe markup. */
export function openGraphOf(
  $: CheerioAPI,
  pageUrl: URL,
): Pick<
  ExtractedRecipe,
  'title' | 'description' | 'imageUrl' | 'sourceName' | 'canonicalUrl'
> {
  const meta = (...keys: string[]) => {
    for (const key of keys) {
      const content = $(`meta[property="${key}"], meta[name="${key}"]`)
        .first()
        .attr('content')
      if (content?.trim()) return content.trim()
    }
    return ''
  }

  return {
    title: cleanText(
      meta('og:title', 'twitter:title') || $('title').first().text(),
    ),
    description: cleanText(
      meta('og:description', 'description', 'twitter:description'),
    ),
    imageUrl: absoluteHttpUrl(
      meta(
        'og:image:secure_url',
        'og:image',
        'twitter:image',
        'twitter:image:src',
      ),
      pageUrl,
    ),
    sourceName: cleanText(meta('og:site_name', 'application-name')),
    canonicalUrl: absoluteHttpUrl(
      $('link[rel="canonical"]').first().attr('href') || meta('og:url'),
      pageUrl,
    ),
  }
}
