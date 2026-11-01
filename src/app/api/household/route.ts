import { type NextRequest, NextResponse } from 'next/server'
import { refused } from '@/app/api/household-response'
import { fromElsewhere } from '@/app/api/responses'
import { HOUSEHOLD_LIMITS } from '@/constants'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import {
  createHouseholdSchema,
  renameHouseholdSchema,
} from '@/schemas/household-schema'
import { householdService } from '@/server/household'

const invalidName = () =>
  errorResponse(
    'INVALID_NAME',
    `A household’s name can be up to ${HOUSEHOLD_LIMITS.nameLength} characters.`,
    400,
  )

/** The person's household, if they're in one, and the invitations to them. */
export const GET = withUser(async (_req, _context, user) =>
  NextResponse.json(await householdService.getState(user.id)),
)

/** Makes a household, with a name or none, for someone who isn't in one. */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  // A household needs no name, so it can be made without a body
  const parsed = createHouseholdSchema.safeParse((await readJson(req)) ?? {})
  if (!parsed.success) return invalidName()

  const result = await householdService.createHousehold(
    user.id,
    parsed.data.name,
  )
  if ('error' in result) return refused(result)
  return NextResponse.json(result, { status: 201 })
})

/** Names the person's household, or clears its name with ''. */
export const PATCH = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = renameHouseholdSchema.safeParse(await readJson(req))
  if (!parsed.success) return invalidName()

  const result = await householdService.renameHousehold(
    user.id,
    parsed.data.name,
  )
  if ('error' in result) return refused(result)
  return NextResponse.json(result)
})
