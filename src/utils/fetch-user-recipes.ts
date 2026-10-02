import type { Recipe } from '@/generated/prisma/browser'

export async function fetchUserRecipes(): Promise<Recipe[]> {
  const res = await fetch('/api/user', {
    method: 'GET',
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
    },
  })

  const data = await res.json()

  return data?.recipes || []
}
