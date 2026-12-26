import { NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { supportService } from '@/server/support'

/** Whether, and at what tier, the person supports Feast Planner. */
export const GET = withUser(async (_req, _context, user) =>
  NextResponse.json(await supportService.supportState(user.id)),
)
