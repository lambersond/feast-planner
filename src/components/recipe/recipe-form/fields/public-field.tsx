import { useId } from 'react'
import { useSession } from 'next-auth/react'
import { useWatch } from 'react-hook-form'
import { useRecipeForm } from './use-recipe-form'
import { isPublicLocked } from './utils'
import { Switch } from '@/components/common'
import { MAX_PUBLIC_RECIPES } from '@/constants'
import { usePublicRecipeCount } from '@/hooks/use-recipes'
import type { PublicFieldProps } from './types'

/**
 * Whether anyone with the link can view the recipe, turned off once the
 * person has as many public recipes as anyone may.
 */
export function PublicField({ recipeId }: Readonly<PublicFieldProps>) {
  const { control, register } = useRecipeForm()
  const { data: session } = useSession()
  const otherPublicRecipes = usePublicRecipeCount(session?.user?.id, recipeId)
  const isPublic = useWatch({ control, name: 'public' })
  const hintId = useId()
  const locked = isPublicLocked(isPublic, otherPublicRecipes)
  const hint = locked
    ? `You already have ${MAX_PUBLIC_RECIPES} public recipes. Make one private to share this one.`
    : `Anyone with the link can view a public recipe. You can have up to ${MAX_PUBLIC_RECIPES}.`

  return (
    <div className='flex flex-col gap-1'>
      <Switch
        name='public'
        label='Public'
        role='switch'
        register={register}
        disabled={locked}
        aria-describedby={hintId}
      />
      <p id={hintId} className='text-xs text-text-secondary'>
        {hint}
      </p>
    </div>
  )
}
