import { onEnter } from './keys'
import { RemoveButton } from './remove-button'
import { useRecipeForm } from './use-recipe-form'
import { range } from './utils'
import { Input } from '@/components/common/input'
import { RECIPE_LIMITS } from '@/constants'
import type { IngredientSwapsProps } from './types'

/**
 * The swaps under an ingredient row: a box after "or" for each other
 * ingredient that will do instead, with a button that removes it. Each box
 * ends where the row's ingredient box ends, its button under the row's menu.
 */
export function IngredientSwaps({
  index,
  count,
  onNext,
  onRemove,
}: Readonly<IngredientSwapsProps>) {
  const { register } = useRecipeForm()
  const ingredient = `ingredient ${index + 1}`

  return (
    <div className='flex flex-col gap-2'>
      {range(0, count).map(swap => (
        <div key={swap} className='flex items-center gap-2'>
          {/* Each box is named for screen readers instead */}
          <span aria-hidden className='shrink-0 pl-3 text-text-secondary'>
            or
          </span>
          <Input
            name={`ingredients.${index}.swaps.${swap}`}
            register={register}
            // A swap typed or emptied can settle the row's missing ingredient
            registerOptions={{ deps: `ingredients.${index}.name` }}
            aria-label={`Swap ${swap + 1} for ${ingredient}`}
            placeholder='Another ingredient'
            maxLength={RECIPE_LIMITS.swap}
            hideError
            width='none'
            containerClassName='min-w-0 flex-1'
            enterKeyHint='next'
            onKeyDown={onEnter(onNext)}
          />
          <RemoveButton
            label={`Remove swap ${swap + 1} for ${ingredient}`}
            onClick={() => onRemove(swap)}
          />
        </div>
      ))}
    </div>
  )
}
