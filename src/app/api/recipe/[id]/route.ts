import { NextResponse, type NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import prisma from '@/lib/prisma'
import { validateToken } from '@/utils/validate-token'
import type { Recipe } from '@prisma/client'

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const token = validateToken(await getToken({ req }))

  const recipe = await prisma.recipe.findUnique({
    where: {
      id: +params.id,
      authorId: token.id as number,
    },
  })

  return new NextResponse<Recipe>(JSON.stringify(recipe))
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const token = validateToken(await getToken({ req }))

  await prisma.recipe.delete({
    where: {
      id: +params.id,
      authorId: token.id as number,
    },
  })

  return new NextResponse()
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const token = validateToken(await getToken({ req }))

  const data = await req.json()

  const recipe = await prisma.recipe.update({
    data,
    where: {
      id: +params.id,
      authorId: token.id as number,
    },
  })

  return new NextResponse<Recipe>(JSON.stringify(recipe))
}
