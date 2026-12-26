import { type NextRequest, NextResponse } from 'next/server'
import { fromElsewhere } from '@/app/api/responses'
import { refused } from '@/app/api/support-response'
import { withUser } from '@/lib/auth-handlers'
import { supportService } from '@/server/support'

/** The address of Stripe's Customer Portal, for the person's support. */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const result = await supportService.openPortal(user.id, req.nextUrl.origin)
  if ('error' in result) return refused(result)
  return NextResponse.json(result)
})
