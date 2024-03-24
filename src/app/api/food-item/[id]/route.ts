import { NextResponse, type NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'
import prisma from '@/lib/prisma'
import { validateToken } from '@/utils/validate-token'
import type { FoodItem } from '@prisma/client'

export async function GET(req: NextRequest, { params }: { params: { id: number } }) {
  const token = validateToken(await getToken({ req }))

  const foodItem = await prisma.foodItem.findUnique({
    where: {
      id: params.id,
      authorId: token.id as number,
    },
  })

  return new NextResponse<FoodItem>(JSON.stringify(foodItem))
}

export async function DELETE(req: NextRequest, { params }: { params: { id: number } }) {
  const token = validateToken(await getToken({ req }))

  await prisma.foodItem.delete({
    where: {
      id: params.id,
      authorId: token.id as number,
    },
  })

  return new NextResponse()
}

export async function PUT(req: NextRequest, { params }: { params: { id: number } }) {
  const token = validateToken(await getToken({ req }))

  const data = await req.json()

  const foodItem = await prisma.foodItem.update({
    data,
    where: {
      id: params.id,
      authorId: token.id as number,
    },
  })

  return new NextResponse<FoodItem>(JSON.stringify(foodItem))
}
