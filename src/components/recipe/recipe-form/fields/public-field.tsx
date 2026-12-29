import { useId } from 'react'
import { Lock } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { useWatch } from 'react-hook-form'
import { privateLine } from '../../utils/recipe-access'
import { useRecipeForm } from './use-recipe-form'
import { isPublicLocked } from './utils'
import { Switch } from '@/components/common'
import { MAX_PUBLIC_RECIPES } from '@/constants'
import { usePublicRecipeCount } from '@/hooks/use-recipes'
import type { PublicFieldProps } from './types'

/**
 * Whether anyone with the link can view the recipe, for whoever made it,
 * turned off once they have as many public recipes as anyone may. One
 * imported from a site, or a copy someone shared, stays private, which a
 * line in its place says, with why. Anyone else editing it leaves it as it
 * is.
 */
export function PublicField({
  recipeId,
  editAs,
  imported,
  sharedBy,
}: Readonly<PublicFieldProps>) {
  const { control, register } = useRecipeForm()
  const { data: session } = useSession()
  const otherPublicRecipes = usePublicRecipeCount(session?.user?.id, recipeId)
  const [isPublic, sourceUrl] = useWatch({
    control,
    name: ['public', 'sourceUrl'],
  })
  const hintId = useId()

  // A new recipe is the person's own
  if (recipeId !== undefined && editAs !== 'maker') return
  const staysPrivate = privateLine({ imported, sourceUrl, sharedBy })
  if (staysPrivate) {
    return (
      <p className='flex items-start gap-2 text-sm text-text-secondary'>
        <Lock aria-hidden className='mt-0.5 size-4 shrink-0' />
        {staysPrivate}
      </p>
    )
  }

  const locked = isPublicLocked(isPublic, otherPublicRecipes)
  const hint = locked
    ? `You already have ${MAX_PUBLIC_RECIPES} public recipes. Make one private to share this one.`
    : `Anyone with the link can view it. You can have up to ${MAX_PUBLIC_RECIPES} public recipes.`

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
