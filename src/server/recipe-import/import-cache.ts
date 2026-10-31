import 'server-only'
import prisma from '@/lib/prisma'
import { type RecipeInput, recipeSchema } from '@/schemas/recipe-schema'
import type { ImportMethod, Prisma } from '@prisma/client'

const DAY_MS = 86_400_000

// Recipe pages rarely change, so a page read once is good for months
const FRESH_FOR_DAYS = 90

// What the importer knows how to read, kept with each page it reads, so a
// page read before it learned something is read again rather than reused.
// Raise it when the importer learns something that changes what it reads
// from a page. 2: the headings a recipe card shows between its steps.
const READER_VERSION = 2

// The version of the importer that read a kept page, if it says
function readerOf(recipe: Prisma.JsonValue) {
  if (typeof recipe !== 'object' || recipe === null || Array.isArray(recipe)) {
    return
  }
  return typeof recipe.reader === 'number' ? recipe.reader : undefined
}

/** How the recipe was read from its page. */
export type ReadMethod = 'markup' | 'ai'

export type CachedImport = {
  id: number
  /** Every link known to lead to the page. */
  urls: string[]
  recipe: RecipeInput
  method: ReadMethod
}

const fromStored = (method: ImportMethod): ReadMethod =>
  method === 'AI' ? 'ai' : 'markup'
const toStored = (method: ReadMethod): ImportMethod =>
  method === 'ai' ? 'AI' : 'MARKUP'

// Prisma writes JSON with JSON.stringify, which leaves out undefined fields
const toJson = (recipe: RecipeInput) =>
  recipe as unknown as Prisma.InputJsonObject

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])]

/**
 * The latest import of a page any of these links lead to, if still fresh
 * and read as the importer reads pages now.
 */
export async function findImport(
  urls: string[],
  now = new Date(),
): Promise<CachedImport | undefined> {
  if (urls.length === 0) return

  const row = await prisma.recipeImport.findFirst({
    where: {
      urls: { hasSome: urls },
      readAt: { gte: new Date(now.getTime() - FRESH_FOR_DAYS * DAY_MS) },
    },
    orderBy: { readAt: 'desc' },
    select: { id: true, urls: true, recipe: true, method: true },
  })
  // Read before the importer learned what it reads now: read it again
  if (!row || (readerOf(row.recipe) ?? 1) < READER_VERSION) return

  // Saved by an older version and no longer a valid recipe: read it again
  const parsed = recipeSchema.safeParse(row.recipe)
  if (!parsed.success) return

  return {
    id: row.id,
    urls: row.urls,
    recipe: parsed.data,
    method: fromStored(row.method),
  }
}

/**
 * Keeps what a page said for whoever imports it next. An earlier import of
 * the same page is brought up to date instead of kept alongside.
 */
export async function saveImport(entry: {
  urls: string[]
  recipe: RecipeInput
  method: ReadMethod
}) {
  const data = {
    recipe: { ...toJson(entry.recipe), reader: READER_VERSION },
    method: toStored(entry.method),
    readAt: new Date(),
  }
  const earlier = await prisma.recipeImport.findFirst({
    where: { urls: { hasSome: entry.urls } },
    orderBy: { readAt: 'desc' },
    select: { id: true, urls: true },
  })

  await (earlier
    ? prisma.recipeImport.update({
        where: { id: earlier.id },
        data: { ...data, urls: union(earlier.urls, entry.urls) },
      })
    : prisma.recipeImport.create({ data: { ...data, urls: entry.urls } }))
}

/**
 * Adds links that led to an import, so they find it straight away next
 * time. The page isn't read again, so the import doesn't count as newer.
 */
export async function addImportUrls(found: CachedImport, urls: string[]) {
  const added = urls.filter(url => !found.urls.includes(url))
  if (added.length === 0) return

  await prisma.recipeImport.update({
    where: { id: found.id },
    data: { urls: { push: added } },
  })
}

/** How many pages AI has read for this person since `since`. */
export function countAiReads(userId: number, since: Date) {
  return prisma.aiPageRead.count({
    where: { userId, createdAt: { gte: since } },
  })
}

export async function recordAiRead(userId: number) {
  await prisma.aiPageRead.create({ data: { userId } })
}
