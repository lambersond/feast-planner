import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { pageImportSchema } from '@/schemas/recipe-schema'
import { quickAdd } from '@/server/recipe-draft'

// As for any page a browser sends: AI can take up to 25 seconds to read it
export const maxDuration = 60

/**
 * Adds the recipe on a page the extension sent, straight away: saved when
 * it's whole, kept as a draft when it's missing something, or not kept
 * when there's no recipe.
 */
export const POST = withUser(async (req: NextRequest, _context, user) => {
  const parsed = pageImportSchema.safeParse(await readJson(req))
  if (!parsed.success) {
    return errorResponse('INVALID_PAGE', parsed.error.issues[0].message, 400)
  }

  const result = await quickAdd(user.id, parsed.data)
  switch (result.status) {
    case 'none': {
      return errorResponse('NOT_A_RECIPE', result.message, 422)
    }
    case 'failed': {
      return errorResponse(result.error, result.message, 422)
    }
    case 'saved': {
      return NextResponse.json(result)
    }
    default: {
      return NextResponse.json(result, { status: 201 })
    }
  }
})
