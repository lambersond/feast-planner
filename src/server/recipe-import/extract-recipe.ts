import { load } from 'cheerio'
import { recipeFromJsonLd } from './json-ld'
import { recipeFromMicrodata } from './microdata'
import { openGraphOf } from './open-graph'
import type { ExtractedRecipe, RecipeSource } from './types'

function siteNameOf(url: URL) {
  return url.hostname.replace(/^www\./, '')
}

/** Uses the page's canonical URL unless it points to a different site. */
function canonicalOf(candidate: string, pageUrl: URL) {
  const url = new URL(candidate || pageUrl.href)
  if (siteNameOf(url) !== siteNameOf(pageUrl)) return pageUrl.href
  url.hash = ''
  return url.href
}

function totalOf(prep?: number, cook?: number) {
  return prep || cook ? (prep ?? 0) + (cook ?? 0) : undefined
}

/**
 * Extracts a recipe from a page's HTML, preferring JSON-LD, then microdata.
 * Page metadata (Open Graph, `<title>`, canonical link) fills in anything the
 * recipe markup leaves out, so a page without a recipe still yields a title
 * and image.
 */
export function extractRecipe(
  html: string,
  pageUrl: URL,
): { recipe: ExtractedRecipe; source: RecipeSource } {
  const $ = load(html)
  const page = openGraphOf($, pageUrl)

  const jsonLd = recipeFromJsonLd($, pageUrl)
  const microdata = jsonLd ? undefined : recipeFromMicrodata($, pageUrl)
  const structured = jsonLd ?? microdata ?? {}

  const recipe: ExtractedRecipe = {
    title: structured.title || page.title,
    description: structured.description || page.description,
    imageUrl: structured.imageUrl || page.imageUrl,
    sourceName: page.sourceName || structured.sourceName || siteNameOf(pageUrl),
    canonicalUrl: canonicalOf(
      page.canonicalUrl || structured.canonicalUrl || '',
      pageUrl,
    ),
    prepTime: structured.prepTime,
    cookTime: structured.cookTime,
    totalTime:
      structured.totalTime ?? totalOf(structured.prepTime, structured.cookTime),
    servings: structured.servings,
    calories: structured.calories,
    tags: structured.tags ?? [],
    ingredients: structured.ingredients ?? [],
    steps: structured.steps ?? [],
  }

  let source: RecipeSource = 'none'
  if (jsonLd) source = 'json-ld'
  else if (microdata) source = 'microdata'

  return { recipe, source }
}
