import { type NextRequest, NextResponse } from 'next/server'
import { done, fromElsewhere } from '@/app/api/household/household-response'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import {
  forgetDeviceSchema,
  pushSubscriptionSchema,
} from '@/schemas/household-schema'
import { pushService } from '@/server/push'

const invalidDevice = () =>
  errorResponse(
    'INVALID_DEVICE',
    'This browser’s notification details couldn’t be read.',
    400,
  )

/** Saves the browser the person turned notifications on in. */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = pushSubscriptionSchema.safeParse(await readJson(req))
  if (!parsed.success) return invalidDevice()

  const failure = await pushService.saveDevice(user.id, parsed.data)
  if (failure?.error === 'INVALID_DEVICE') return invalidDevice()
  if (failure) return errorResponse(failure.error, failure.message, 503)
  return new NextResponse(undefined, { status: 201 })
})

/** Stops notifying one of the person's browsers, if it was notified. */
export const DELETE = withUser(async (req: NextRequest, _context, user) => {
  const elsewhere = fromElsewhere(req)
  if (elsewhere) return elsewhere

  const parsed = forgetDeviceSchema.safeParse(await readJson(req))
  if (!parsed.success) return invalidDevice()

  await pushService.forgetDevice(user.id, parsed.data.endpoint)
  return done()
})
