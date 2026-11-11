import { type NextRequest, NextResponse } from 'next/server'
import { fromElsewhere } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { addLabelsSchema } from '@/schemas/recipe-schema'
import { recipeTagService } from '@/server/recipe'
import type { z } from 'zod'

const invalid = ({ issues }: z.ZodError) =>
  errorResponse('INVALID_LABELS', issues[0].message, 400)

/**
 * What adding labels to recipes would do, changing nothing, for the person
 * to confirm: `id` once for each recipe, and `add` once for each label.
 */
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const params = req.nextUrl.searchParams
  const parsed = addLabelsSchema.safeParse({
    recipeIds: params.getAll('id').map(Number),
    add: params.getAll('add'),
  })
  if (!parsed.success) return invalid(parsed.error)

  return NextResponse.json(
    await recipeTagService.previewAddLabels(user.id, parsed.data),
  )
})

/**
 * Adds labels to those of some recipes the person can edit, and says how
 * many changed, already had them, couldn't take them all, and were left as
 * they are.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = addLabelsSchema.safeParse(await readJson(req))
  if (!parsed.success) return invalid(parsed.error)

  return NextResponse.json(
    await recipeTagService.addLabels(user.id, parsed.data),
  )
})
