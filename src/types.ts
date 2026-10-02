import type { Recipe } from '@/generated/prisma/browser'
import type { Session } from 'next-auth'

export type UpsertRecipe = Pick<Recipe, 'title' | 'sourceUrl' | 'imageUrl'> & {
  id?: number
}

export interface ModifiedSession extends Session {
  user?: Session['user'] & { id: number }
}
