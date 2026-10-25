import type { RecipeSummary } from '@/schemas/recipe-schema'

/**
 * The person's library: their recipes and, in a household, every member's,
 * each once. Another member's says whose it is, in `addedBy`.
 */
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
