import { NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import prisma from '@/lib/prisma'
import { recipeService } from '@/server/recipe'

// Kept for Feast Planner's server only. This answer is also saved on the
// device for offline use, so it leaves them out
const SERVER_ONLY = { stripeCustomerId: true, supportTier: true } as const

/**
 * The person's account with their recipe library: every recipe anyone in
 * their household saved, or just theirs when they're in none.
 */
export const GET = withUser(async (_req, _context, user) => {
  const [account, recipes] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, omit: SERVER_ONLY }),
    recipeService.getLibrary(user.id),
  ])

  return NextResponse.json({ ...account, recipes })
})
