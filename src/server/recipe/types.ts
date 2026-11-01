/** Someone whose recipes the person sees, by the name they go by. */
export type Person = { userId: number; firstName: string }

export type RecipeFailure = {
  error: 'NOT_FOUND' | 'PUBLIC_LIMIT_REACHED' | 'PHOTO_REFUSED'
  message: string
}
