import { type NextRequest, NextResponse } from 'next/server'
import { refused } from '@/app/api/support-response'
import { supportEvents } from '@/server/support'

/**
 * Where Stripe sends the events chosen for Feast Planner's webhook, signed
 * with its secret: changes to subscriptions, and customers deleted. The
 * body is read as it came, as the signature is of exactly that. An answer
 * other than 200 has Stripe send the event again later.
 */
export async function POST(req: NextRequest) {
  const failure = await supportEvents.receiveEvent(
    await req.text(),
    req.headers.get('stripe-signature'),
  )
  if (failure) return refused(failure)
  return NextResponse.json({ received: true })
}
