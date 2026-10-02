import { PrismaClient } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { validateToken } from '@/utils/validate-token'

const prisma = new PrismaClient()

export async function GET(req: NextRequest) {
  const token = validateToken(await getToken({ req }))

  const foundUser = await prisma.user.findUnique({
    where: {
      id: token.id as number,
    },
    include: {
      recipes: {
        select: {
          id: true,
          title: true,
          sourceUrl: true,
          imageUrl: true,
        },
      },
    },
  })

  return new NextResponse(JSON.stringify(foundUser))
}
