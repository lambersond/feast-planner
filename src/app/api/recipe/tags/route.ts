import { type NextRequest, NextResponse } from 'next/server'
import { fromElsewhere } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { relabelSchema } from '@/schemas/recipe-schema'
import { recipeTagService } from '@/server/recipe'
import type { z } from 'zod'

const invalid = ({ issues }: z.ZodError) =>
  errorResponse('INVALID_LABELS', issues[0].message, 400)

/**
 * What changing labels would do, changing nothing, for the person to
 * confirm: `from` once for each label, and `to`, or none to take them off.
 */
export const GET = withUser(async (req: NextRequest, _context, user) => {
  const params = req.nextUrl.searchParams
  const parsed = relabelSchema.safeParse({
    from: params.getAll('from'),
    to: params.get('to') ?? undefined,
  })
  if (!parsed.success) return invalid(parsed.error)

  return NextResponse.json(
    await recipeTagService.previewRelabel(user.id, parsed.data),
  )
})

/**
 * Changes labels on every recipe the person can edit, or takes them off,
 * and says how many changed and how many in their library kept theirs.
 */
export const PATCH = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = relabelSchema.safeParse(await readJson(req))
  if (!parsed.success) return invalid(parsed.error)

  return NextResponse.json(
    await recipeTagService.relabelRecipes(user.id, parsed.data),
  )
})
