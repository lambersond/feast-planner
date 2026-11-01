import type { ShrunkPhoto } from '@/utils/types'

/**
 * A photo picked for a recipe, with its address once Feast Planner keeps it,
 * so trying again doesn't send it twice.
 */
export type PickedPhoto = ShrunkPhoto & { url?: string }
