import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import prisma from '@/lib/prisma'
import { validateToken } from '@/utils/validate-token'

export async function GET(req: NextRequest) {
  const token = validateToken(await getToken({ req }))

  const foundUser = await prisma.user.findUnique({
    where: {
      id: token.id as number,
    },
    include: {
      recipes: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          title: true,
          sourceUrl: true,
          sourceName: true,
          imageUrl: true,
          public: true,
          authorId: true,
          tags: true,
          prepTime: true,
          cookTime: true,
          totalTime: true,
          calories: true,
        },
      },
    },
  })

  return new NextResponse(JSON.stringify(foundUser))
}
