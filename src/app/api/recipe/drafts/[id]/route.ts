import { NextResponse } from 'next/server'
import { errorResponse, withUser } from '@/lib/auth-handlers'
import { draftService } from '@/server/recipe-draft'
import { parseId } from '@/utils/parse-id'

type Context = { params: Promise<{ id: string }> }

const notFound = () =>
  errorResponse('NOT_FOUND', "That draft doesn't exist or isn't yours.", 404)

/** A draft, to finish in the recipe form. */
export const GET = withUser<Context>(async (_req, { params }, user) => {
  const { id: rawId } = await params
  const id = parseId(rawId)
  const draft = id && (await draftService.getDraft(user.id, id))

  return draft ? NextResponse.json(draft) : notFound()
})

/** Deletes a draft, once it's saved or not wanted. */
export const DELETE = withUser<Context>(async (_req, { params }, user) => {
  const { id: rawId } = await params
  const id = parseId(rawId)
  const deleted = id && (await draftService.deleteDraft(user.id, id))

  return deleted ? new NextResponse(undefined, { status: 204 }) : notFound()
})
