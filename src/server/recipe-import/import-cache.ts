import 'server-only'
import prisma from '@/lib/prisma'
import { type RecipeInput, recipeSchema } from '@/schemas/recipe-schema'
import type { CachedImport, ImportEntry, ReadMethod } from './types'
import type { ImportMethod, Prisma } from '@prisma/client'

const DAY_MS = 86_400_000

// Recipe pages rarely change, so a page read once is good for months
const FRESH_FOR_DAYS = 90

// What the importer knows how to read, kept with each page it reads, so a
// page read before it learned something is read again rather than reused.
// Raise it when the importer learns something that changes what it reads
// from a page. 2: the headings a recipe card shows between its steps.
// 3: times written with every part, as "P0Y0M0DT0H20M0.000S".
const READER_VERSION = 3

// The version of the importer that read a kept page, if it says
function readerOf(recipe: Prisma.JsonValue) {
  if (typeof recipe !== 'object' || recipe === null || Array.isArray(recipe)) {
    return
  }
  return typeof recipe.reader === 'number' ? recipe.reader : undefined
}

// Read before the importer learned what it reads now: to be read again
const readByOlderImporter = (recipe: Prisma.JsonValue) =>
  (readerOf(recipe) ?? 1) < READER_VERSION

const freshSince = (now: Date) =>
  new Date(now.getTime() - FRESH_FOR_DAYS * DAY_MS)

// What a page said that's still reused for whoever imports it next
const inUse = (row: { readAt: Date; recipe: Prisma.JsonValue }, now: Date) =>
  row.readAt >= freshSince(now) && !readByOlderImporter(row.recipe)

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
 * and read as the importer reads pages now, for this person: trusted when
 * the server read it, or they sent it from their browser. One that's
 * trusted comes first, so what someone else's browser sent later under one
 * of its links doesn't hide it.
 */
export async function findImport(
  urls: string[],
  userId: number,
  now = new Date(),
): Promise<CachedImport | undefined> {
  if (urls.length === 0) return

  const latest = (where: Prisma.RecipeImportWhereInput) =>
    prisma.recipeImport.findFirst({
      where: {
        urls: { hasSome: urls },
        readAt: { gte: freshSince(now) },
        ...where,
      },
      orderBy: { readAt: 'desc' },
      select: {
        id: true,
        urls: true,
        recipe: true,
        method: true,
        fromBrowser: true,
        sentById: true,
      },
    })
  const row =
    (await latest({ OR: [{ fromBrowser: false }, { sentById: userId }] })) ??
    (await latest({}))
  if (!row || readByOlderImporter(row.recipe)) return

  // Saved by an older version and no longer a valid recipe: read it again
  const parsed = recipeSchema.safeParse(row.recipe)
  if (!parsed.success) return

  return {
    id: row.id,
    urls: row.urls,
    recipe: parsed.data,
    method: fromStored(row.method),
    trusted: !row.fromBrowser || row.sentById === userId,
  }
}

/**
 * Whether the server read a page any of these links lead to that's still in
 * use. Its latest read is the one: a read after it is fresher, and by the
 * same importer or a newer one.
 */
async function serverReadInUse(urls: string[], now: Date) {
  const read = await prisma.recipeImport.findFirst({
    where: { urls: { hasSome: urls }, fromBrowser: false },
    orderBy: { readAt: 'desc' },
    select: { readAt: true, recipe: true },
  })
  return read ? inUse(read, now) : false
}

/**
 * Keeps what a page said for whoever imports it next. An earlier import of
 * the same page is brought up to date instead of kept alongside, except
 * that a page sent from someone's browser, `sentBy` saying whose, isn't
 * kept while the server's read of any of its links is still in use, in its
 * place or ahead of it: the server's is reused for anyone, and the
 * browser's could say anything.
 */
export async function saveImport(entry: ImportEntry, sentBy?: number) {
  const now = new Date()
  const fromBrowser = sentBy !== undefined
  if (fromBrowser && (await serverReadInUse(entry.urls, now))) return

  const earlier = await prisma.recipeImport.findFirst({
    where: { urls: { hasSome: entry.urls } },
    orderBy: { readAt: 'desc' },
    select: { id: true, urls: true },
  })

  const data = {
    recipe: { ...toJson(entry.recipe), reader: READER_VERSION },
    method: toStored(entry.method),
    readAt: now,
    fromBrowser,
  }
  const sender = sentBy === undefined ? undefined : { connect: { id: sentBy } }

  // Nothing is read back, so only the id, not the recipe just written
  await (earlier
    ? prisma.recipeImport.update({
        where: { id: earlier.id },
        data: {
          ...data,
          urls: union(earlier.urls, entry.urls),
          // Whoever sent the earlier one, if anyone, no longer did
          sentBy: sender ?? { disconnect: true },
        },
        select: { id: true },
      })
    : prisma.recipeImport.create({
        data: { ...data, urls: entry.urls, sentBy: sender },
        select: { id: true },
      }))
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
    select: { id: true },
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
