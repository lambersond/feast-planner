import { NextResponse, type NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import prisma from '@/lib/prisma'
import { validateToken } from '@/utils/validate-token'
import type { Recipe } from '@/generated/prisma/client'

type RouteParams = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const token = validateToken(await getToken({ req }))

  const recipe = await prisma.recipe.findUnique({
    where: {
      id: +id,
      authorId: token.id as number,
    },
  })

  return new NextResponse<Recipe>(JSON.stringify(recipe))
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const token = validateToken(await getToken({ req }))

  await prisma.recipe.delete({
    where: {
      id: +id,
      authorId: token.id as number,
    },
  })

  return new NextResponse()
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  const { id } = await params
  const token = validateToken(await getToken({ req }))

  const data = await req.json()

  const recipe = await prisma.recipe.update({
    data,
    where: {
      id: +id,
      authorId: token.id as number,
    },
  })

  return new NextResponse<Recipe>(JSON.stringify(recipe))
}
