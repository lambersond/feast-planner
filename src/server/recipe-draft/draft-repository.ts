import 'server-only'
import prisma from '@/lib/prisma'
import type { RecipeInput } from '@/schemas/recipe-schema'
import type { Prisma } from '@prisma/client'

export type DraftRow = {
  id: number
  sourceUrl: string
  recipe: RecipeInput
  warnings: string[]
  updatedAt: Date
}

const toRow = (draft: {
  id: number
  sourceUrl: string
  recipe: Prisma.JsonValue
  warnings: string[]
  updatedAt: Date
}): DraftRow => ({ ...draft, recipe: draft.recipe as RecipeInput })

export async function findDrafts(userId: number) {
  const drafts = await prisma.recipeDraft.findMany({
    where: { userId },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
  })
  return drafts.map(draft => toRow(draft))
}

export async function findDraft(userId: number, id: number) {
  const draft = await prisma.recipeDraft.findFirst({ where: { id, userId } })
  return draft ? toRow(draft) : undefined
}

export async function findDraftFromSource(userId: number, sourceUrl: string) {
  const draft = await prisma.recipeDraft.findFirst({
    where: { userId, sourceUrl },
    orderBy: { id: 'desc' },
  })
  return draft ? toRow(draft) : undefined
}

export async function createDraft(
  userId: number,
  draft: Pick<DraftRow, 'sourceUrl' | 'recipe' | 'warnings'>,
) {
  return toRow(
    await prisma.recipeDraft.create({
      data: { userId, ...draft, recipe: draft.recipe as Prisma.InputJsonValue },
    }),
  )
}

export async function updateDraft(
  id: number,
  draft: Pick<DraftRow, 'recipe' | 'warnings'>,
) {
  return toRow(
    await prisma.recipeDraft.update({
      where: { id },
      data: { ...draft, recipe: draft.recipe as Prisma.InputJsonValue },
    }),
  )
}

export async function deleteDraft(userId: number, id: number) {
  const { count } = await prisma.recipeDraft.deleteMany({
    where: { id, userId },
  })
  return count > 0
}

/** Deletes someone's drafts beyond the newest `keep`. */
export async function deleteOldDrafts(userId: number, keep: number) {
  const old = await prisma.recipeDraft.findMany({
    where: { userId },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    skip: keep,
    select: { id: true },
  })
  if (old.length === 0) return
  await prisma.recipeDraft.deleteMany({
    where: { id: { in: old.map(({ id }) => id) } },
  })
}
