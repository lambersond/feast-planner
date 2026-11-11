import 'server-only'
import { savedByAny } from './recipe-access'
import prisma from '@/lib/prisma'
import type { Db } from '../types'
import type { TagChange } from './types'

/**
 * The recipes any of some people made that have any of `tags`, with their
 * tags, locked until `db`'s transaction ends, so a save of one meanwhile
 * waits for it and then writes what its form has, as saves of one recipe do
 * in turn. Locked in order, so two changes at once can't wait on each other.
 * Found by maker first, with their index: a household is a few people.
 */
export async function findTaggedBy(db: Db, makerIds: number[], tags: string[]) {
  return db.$queryRaw<TagChange[]>`
    SELECT "id", "tags" FROM "Recipe"
    WHERE "authorId" = ANY(${makerIds}::int[]) AND "tags" && ${tags}::text[]
    ORDER BY "id"
    FOR UPDATE`
}

/**
 * Those of some recipes, by id, that any of some people made, with their
 * tags, locked until `db`'s transaction ends, in order, as findTaggedBy
 * locks them. Found by id, with the primary key: at most a few hundred.
 */
export async function lockMadeBy(
  db: Db,
  makerIds: number[],
  recipeIds: number[],
) {
  return db.$queryRaw<TagChange[]>`
    SELECT "id", "tags" FROM "Recipe"
    WHERE "id" = ANY(${recipeIds}::int[]) AND "authorId" = ANY(${makerIds}::int[])
    ORDER BY "id"
    FOR UPDATE`
}

/** Those of some recipes, by id, that any of some people made, with their tags. */
export async function findMadeBy(
  makerIds: number[],
  recipeIds: number[],
): Promise<TagChange[]> {
  return prisma.recipe.findMany({
    where: { id: { in: recipeIds }, authorId: { in: makerIds } },
    select: { id: true, tags: true },
  })
}

/** How many recipes any of some people made have any of `tags`. */
export async function countTaggedBy(makerIds: number[], tags: string[]) {
  return prisma.recipe.count({
    where: { authorId: { in: makerIds }, tags: { hasSome: tags } },
  })
}

/**
 * How many recipes in some people's library have any of `tags` though none
 * of them made them, as with one saved from someone outside their household.
 */
export async function countOthersTagged(
  userIds: number[],
  tags: string[],
  db: Db = prisma,
) {
  return db.recipe.count({
    where: {
      ...savedByAny(userIds),
      authorId: { notIn: userIds },
      tags: { hasSome: tags },
    },
  })
}

/**
 * Gives recipes the tags in `changes`, each its own, in one statement. They
 * go as JSON, as Postgres has no array of arrays of different lengths, and
 * keep their order. Prisma sets updatedAt only on its own writes, in UTC,
 * which the column doesn't say, so it's set here as Prisma would.
 */
export async function setTags(db: Db, changes: TagChange[]) {
  if (changes.length === 0) return
  await db.$executeRaw`
    UPDATE "Recipe" AS recipe
    SET "tags" = ARRAY(
          SELECT listed.tag
          FROM jsonb_array_elements_text(changed.tags)
            WITH ORDINALITY AS listed(tag, position)
          ORDER BY listed.position),
        "updatedAt" = (now() AT TIME ZONE 'UTC')
    FROM jsonb_to_recordset(${JSON.stringify(changes)}::jsonb)
      AS changed(id int, tags jsonb)
    WHERE recipe."id" = changed.id`
}
