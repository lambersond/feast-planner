import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import prisma from '@/lib/prisma'

export async function GET(req: NextRequest) {
  const token = await getToken({ req })

  if (!token) return NextResponse.redirect(new URL('/', req.url))

  const user = await prisma.user.findUnique({
    where: { email: token?.email ?? undefined },
    select: {
      name: true,
      image: true,
      myRecipes: { select: { id: true } },
      recipes: { select: { id: true } },
    },
  })

  return NextResponse.json(
    {
      name: user?.name,
      image: user?.image,
      createdRecipes: user?.myRecipes.length,
      savedRecipes: user?.recipes.length,
    },
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    },
  )
}
