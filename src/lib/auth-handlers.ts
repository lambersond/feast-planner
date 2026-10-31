import { type NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'

export type AuthUser = { id: number }

type AuthenticatedHandler<T> = (
  req: NextRequest,
  context: T,
  user: AuthUser,
) => Promise<Response>

/** An error's code and what to tell the person, with any details of it. */
export function errorResponse(
  error: string,
  message: string,
  status: number,
  details?: Record<string, unknown>,
) {
  return NextResponse.json({ error, message, ...details }, { status })
}

/** Wraps a route handler so it only runs for a signed-in user. */
export function withUser<T = unknown>(handler: AuthenticatedHandler<T>) {
  return async (req: NextRequest, context: T) => {
    const token = await getToken({ req })

    if (!token?.id) {
      return errorResponse('UNAUTHORIZED', 'Sign in to continue.', 401)
    }

    return handler(req, context, { id: token.id })
  }
}

/** Reads a JSON body, or undefined when it isn't valid JSON. */
export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json()
  } catch {
    return undefined
  }
}
