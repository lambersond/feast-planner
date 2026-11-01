import { type NextRequest, NextResponse } from 'next/server'
import { refused } from '@/app/api/household-response'
import { fromElsewhere } from '@/app/api/responses'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { inviteSchema } from '@/schemas/household-schema'
import { householdService } from '@/server/household'

/**
 * Invites an email address to the person's household. It answers the same
 * whether or not anyone has the address.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = inviteSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_EMAIL', 'Enter an email address.', 400)
  }

  const result = await householdService.invite(user.id, parsed.data.email)
  if ('error' in result) return refused(result)
  return NextResponse.json(result, { status: 201 })
})
