import { type NextRequest, NextResponse } from 'next/server'
import { fromElsewhere } from '@/app/api/responses'
import { refused } from '@/app/api/support-response'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { supportChoiceSchema } from '@/schemas/support-schema'
import { supportService } from '@/server/support'

/**
 * Starts paying for the tier or one-time payment the person chose: the
 * address of Stripe's Checkout page for it.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = supportChoiceSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse(
      'INVALID_CHOICE',
      'Choose a tier and how often to pay, or a one-time payment.',
      400,
    )
  }

  const result = await supportService.startCheckout(
    user.id,
    parsed.data,
    req.nextUrl.origin,
  )
  if ('error' in result) return refused(result)
  return NextResponse.json(result)
})
