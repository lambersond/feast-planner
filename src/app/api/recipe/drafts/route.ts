import { NextResponse } from 'next/server'
import { withUser } from '@/lib/auth-handlers'
import { draftService } from '@/server/recipe-draft'

/** The recipes someone has kept as drafts to finish, the newest first. */
export const GET = withUser(async (_req, _context, user) =>
  NextResponse.json({ drafts: await draftService.listDrafts(user.id) }),
)
