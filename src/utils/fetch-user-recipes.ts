import type { RecipeSummary } from '@/schemas/recipe-schema'

export async function fetchUserRecipes(): Promise<RecipeSummary[]> {
  const res = await fetch('/api/user', {
    method: 'GET',
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
    },
  })

  if (!res.ok) throw new Error(`Recipes failed to load: ${res.status}`)

  const data = await res.json()

  return data?.recipes || []
}
