import { type NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import prisma from '@/lib/prisma'
import { fetchOpenGraph } from '@/utils/fetch-open-graph'
import { validateToken } from '@/utils/validate-token'
import type { Recipe } from '@/generated/prisma/client'
import type { UpsertRecipe } from '@/types'

export async function POST(req: NextRequest) {
  const token = validateToken(await getToken({ req }))

  const body: UpsertRecipe = await req.json()
  const { id, ...fields } = body

  if (body.sourceUrl) {
    const metadata = await fetchOpenGraph(body.sourceUrl)
    fields.imageUrl = metadata.image || ''
  }

  const recipe = await prisma.recipe.upsert({
    create: {
      ...fields,
      authorId: token.id as number,
      savedBy: {
        connect: {
          email: token.email || undefined,
        },
      },
    },
    update: {
      ...fields,
    },
    where: {
      id: id ?? -1,
      authorId: token.id as number,
    },
  })

  return new NextResponse<Recipe>(JSON.stringify(recipe))
}
