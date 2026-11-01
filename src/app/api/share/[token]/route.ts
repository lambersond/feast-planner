import { type NextRequest, NextResponse } from 'next/server'
import { done, fromElsewhere } from '@/app/api/responses'
import { shareRefused } from '@/app/api/share-response'
import { withUser } from '@/lib/auth-handlers'
import { shareTokenSchema } from '@/schemas/share-schema'
import { recipeShareService } from '@/server/recipe-share'
import type { TokenContext } from '@/app/api/types'

/**
 * Adds a copy of the recipe a share link gives to the person's recipes, or
 * gives the one they added from it before. Answers with the copy's id.
 */
export const POST = withUser<TokenContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { token } = await params
    const parsed = shareTokenSchema.safeParse(token)
    if (!parsed.success) return shareRefused(recipeShareService.SHARE_GONE)

    const result = await recipeShareService.addCopy(user.id, parsed.data)
    if ('error' in result) return shareRefused(result)
    return NextResponse.json(
      { id: result.id },
      { status: result.added ? 201 : 200 },
    )
  },
)

/**
 * Stops a share link working, straight away, when the person made it. It
 * answers the same when they didn't, or there's no such link, so links
 * can't be probed.
 */
export const DELETE = withUser<TokenContext>(
  async (req: NextRequest, { params }, user) => {
    const elsewhere = fromElsewhere(req)
    if (elsewhere) return elsewhere

    const { token } = await params
    await recipeShareService.stopLink(user.id, token)
    return done()
  },
)
