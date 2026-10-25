import { NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import prisma from '@/lib/prisma'
import { recipeService } from '@/server/recipe'

/**
 * The person's account with their recipe library: every recipe anyone in
 * their household saved, or just theirs when they're in none.
 */
export const GET = withUser(async (_req, _context, user) => {
  const [account, recipes] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id } }),
    recipeService.getLibrary(user.id),
  ])

  return NextResponse.json({ ...account, recipes })
})
