import { type NextRequest, NextResponse } from 'next/server'
import { fromElsewhere } from '@/app/api/responses'
import { refused } from '@/app/api/support-response'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { portalRequestSchema } from '@/schemas/support-schema'
import { supportService } from '@/server/support'

/**
 * The address of Stripe's Customer Portal, for the person's support, which
 * sends them back to the page they opened it from.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  // One with no body comes back to the account page, as does an old app's
  // `{}`, from before the support page
  const parsed = portalRequestSchema.safeParse((await readJson(req)) ?? {})
  if (!parsed.success) {
    return errorResponse(
      'INVALID_RETURN',
      'Say which page to come back to.',
      400,
    )
  }

  const result = await supportService.openPortal(
    user.id,
    req.nextUrl.origin,
    parsed.data.returnTo,
  )
  if ('error' in result) return refused(result)
  return NextResponse.json(result)
})
