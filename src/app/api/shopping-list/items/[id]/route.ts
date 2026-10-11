import { type NextRequest, NextResponse } from 'next/server'
import { errorResponse, readJson, withUser } from '@/lib/auth-handlers'
import { checkItemSchema } from '@/schemas/shopping-list-schema'
import { shoppingListService } from '@/server/shopping-list'
import { parseId } from '@/utils/parse-id'

type Context = { params: Promise<{ id: string }> }

const NOT_FOUND =
  'That isn’t on your shopping list anymore. Refresh the page to see the list.'

/** Checks an item off the list, or back on. */
export const PATCH = withUser<Context>(
  async (req: NextRequest, { params }, user) => {
    const { id: rawId } = await params
    const id = parseId(rawId)
    if (!id) return errorResponse('NOT_FOUND', NOT_FOUND, 404)

    const parsed = checkItemSchema.safeParse(await readJson(req))
    if (!parsed.success) {
      return errorResponse('INVALID_ITEM', 'Say whether it’s checked off.', 400)
    }

    const found = await shoppingListService.checkItem(
      user.id,
      id,
      parsed.data.checked,
    )
    if (!found) return errorResponse('NOT_FOUND', NOT_FOUND, 404)
    return new NextResponse(undefined, { status: 204 })
  },
)
