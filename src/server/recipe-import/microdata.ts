import { normalizeTags, parseCalories, parseServings } from './fields'
import { absoluteHttpUrl, cleanText, splitLines } from './text'
import { parseDuration } from '@/utils/parse-duration'
import {
  groupIngredients,
  isListTitle,
  splitNumberedMethod,
} from '@/utils/recipe-lines'
import type { ExtractedRecipe, ExtractedStep } from './types'
import type { CheerioAPI } from 'cheerio'

type Selection = ReturnType<CheerioAPI>
// An element or text in the page
type PageNode = Selection[number]

// A heading is a short line, not a sentence, a step's number or a time
const MAX_HEADING_LENGTH = 80
const NOT_A_HEADING = /[\d.!?…]|^$/

/**
 * The section a heading between groups of steps names, as "Instant Pot"
 * or "For the sauce:" does, without its colon, or `undefined` for text
 * that isn't one, like a sentence or the list's own title.
 */
function headingOf(text: string) {
  const name = text.replace(/\s*:$/, '')
  if (
    name.length > MAX_HEADING_LENGTH ||
    NOT_A_HEADING.test(name) ||
    isListTitle(text)
  ) {
    return
  }
  return name
}

// The headings a block of text can have among its lines
const HEADINGS = 'h1, h2, h3, h4, h5, h6'

/**
 * Reads the steps in a recipe's instructions, each in the section the
 * heading before its group names, as a JSON-LD HowToSection's name does.
 * Steps are HowToSteps' text, list items or the lines of a block of text,
 * and headings what's between them in the instructions: an element with no
 * steps in it and not part of one, such as an `<h3>` or a section's name,
 * or a heading (`<h1>` to `<h6>`) in a block of text.
 */
function stepsIn($: CheerioAPI, instructions: PageNode[]): ExtractedStep[] {
  const steps: ExtractedStep[] = []
  let section: string | undefined
  const add = (lines: string[]) => {
    for (const text of lines) steps.push(section ? { text, section } : { text })
  }

  // What each instructions element's steps are, and so what holds them
  const units = new Set<PageNode>()
  const blocks = new Set<PageNode>()
  for (const element of instructions) {
    const node = $(element)
    const texts = node.find('[itemprop="text"]')
    const found = texts.length > 0 ? texts : node.find('li')
    for (const unit of found) units.add(unit)
    if (found.length === 0) blocks.add(element)
  }
  const holders = new Set<PageNode>()
  for (const unit of [...units, ...blocks]) {
    for (const parent of $(unit).parents()) holders.add(parent)
  }

  // A block of text is split into its lines, and at its headings
  let html = ''
  const flush = () => {
    add(splitLines(html))
    html = ''
  }
  const readBlock = (block: PageNode) => {
    for (const child of $(block).contents()) {
      const name = $(child).is(HEADINGS)
        ? headingOf(cleanText($(child).text()))
        : undefined
      if (name !== undefined) {
        flush()
        section = name
      } else if ($(child).find(HEADINGS).length > 0) {
        readBlock(child)
        html += '\n'
      } else {
        html += $.html(child)
      }
    }
  }

  // A step's own parts, like a HowToStep's name, aren't headings, nor is
  // text that's one of the recipe's properties, like an ingredient or its
  // own name, though a HowToSection's name is its heading
  const isStepItem = (node: PageNode) =>
    $(node).is('li') || /HowToStep$/i.test($(node).attr('itemtype') ?? '')
  const isSectionName = (element: PageNode) =>
    $(element).is('[itemprop~="name"]') &&
    /HowToSection$/i.test(
      $(element).closest('[itemscope]').attr('itemtype') ?? '',
    )
  const holdsProperty = (node: PageNode) =>
    [
      ...$(node)
        .find('[itemprop]')
        .addBack('[itemprop]')
        .not((_, element) => isSectionName(element)),
    ].some(element => cleanText($(element).text()))
  const visit = (node: PageNode, inStep: boolean) => {
    if (blocks.has(node)) {
      readBlock(node)
      flush()
    } else if (units.has(node)) {
      add([cleanText($(node).text())].filter(Boolean))
    } else if (holders.has(node)) {
      for (const child of $(node).children()) {
        visit(child, inStep || isStepItem(node))
      }
    } else if (!inStep && !holdsProperty(node)) {
      section = headingOf(cleanText($(node).text())) ?? section
    }
  }

  // Several instructions elements are read from what they're all in
  const [first, ...others] = instructions
  const scope = [first, ...$(first).parents()].find(node =>
    others.every(other => $.contains(node, other)),
  )
  visit(scope ?? first, false)
  return steps
}

/**
 * Reads a schema.org Recipe marked up with microdata (`itemprop`
 * attributes), which older recipe sites use instead of JSON-LD.
 */
export function recipeFromMicrodata(
  $: CheerioAPI,
  pageUrl: URL,
): Partial<ExtractedRecipe> | undefined {
  const scope = $('[itemscope][itemtype]')
    .filter((_, element) =>
      ($(element).attr('itemtype') ?? '')
        .split(/\s+/)
        .some(type => /schema\.org\/Recipe$/i.test(type)),
    )
    .first()

  if (scope.length === 0) return undefined

  // Elements with any of the given properties, in document order. Only
  // properties of the recipe itself count, not of nested items such as the
  // author's Person or a review. Older pages use the data-vocabulary names
  // (`ingredient`, `instructions`, ...), so callers pass both.
  const props = (...names: string[]): Selection =>
    scope.find('[itemprop]').filter((_, element) => {
      const props = ($(element).attr('itemprop') ?? '').split(/\s+/)
      return (
        props.some(prop => names.includes(prop)) &&
        $(element).parent().closest('[itemscope]').get(0) === scope.get(0)
      )
    })

  const valueOf = (element: Selection): string => {
    const tag = element.prop('tagName')?.toLowerCase()
    const attribute =
      element.attr('content') ??
      (tag === 'img' || tag === 'source' ? element.attr('src') : undefined) ??
      (tag === 'a' || tag === 'link' ? element.attr('href') : undefined) ??
      (tag === 'time' ? element.attr('datetime') : undefined) ??
      (tag === 'meta' ? '' : undefined)
    return attribute ?? element.text()
  }

  // Calories are a property of the recipe's nutrition, a nested item, or of
  // the recipe itself on older pages
  const caloriesOf = () => {
    const calories = props('nutrition')
      .first()
      .find('[itemprop~="calories"]')
      .first()
    return parseCalories(
      calories.length > 0 ? valueOf(calories) : first('calories'),
    )
  }

  const first = (...names: string[]) => {
    const element = props(...names).first()
    return element.length > 0 ? valueOf(element) : ''
  }

  const all = (...names: string[]) =>
    props(...names)
      .map((_, element) => valueOf($(element)))
      .toArray()

  const instructions = props('recipeInstructions', 'instructions').toArray()

  return {
    title: cleanText(first('name')),
    description: cleanText(first('description', 'summary')),
    imageUrl: absoluteHttpUrl(first('image', 'photo'), pageUrl),
    prepTime: parseDuration(first('prepTime')),
    cookTime: parseDuration(first('cookTime')),
    totalTime: parseDuration(first('totalTime')),
    servings: parseServings(first('recipeYield', 'yield')),
    calories: caloriesOf(),
    tags: normalizeTags(
      all('recipeCategory', 'recipeType'),
      all('recipeCuisine'),
      all('keywords'),
    ),
    ingredients: groupIngredients(
      all('recipeIngredient', 'ingredients', 'ingredient')
        .map(line => cleanText(line))
        .filter(Boolean),
    ),
    steps: splitNumberedMethod(
      instructions.length > 0 ? stepsIn($, instructions) : [],
    ),
  }
}
