import { PrismaClient, type FoodItem } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { validateToken } from '@/utils/validate-token'
import type { UpsertFoodItem } from '@/types'

const prisma = new PrismaClient()

export async function POST(req: NextRequest) {
  const token = validateToken(await getToken({ req }))

  const body: UpsertFoodItem = await req.json()
  const { id, ...fields } = body

  const foodItem = await prisma.foodItem.upsert({
    create: {
      ...fields,
      authorId: token.id as number,
    },
    update: {
      ...fields,
    },
    where: {
      id: id ?? -1,
      authorId: token.id as number,
    },
  })

  return new NextResponse<FoodItem>(JSON.stringify(foodItem))
}
