import type { FoodItem } from '@prisma/client'
import type { Session } from 'next-auth'

export type UpsertFoodItem = Pick<FoodItem, 'title' | 'sourceUrl'> & {
  id?: number
}

export interface ModifiedSession extends Session {
  user?: Session['user'] & { id: number }
}
