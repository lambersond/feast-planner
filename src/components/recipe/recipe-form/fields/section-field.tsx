import { isComposing } from './keys'
import { RemoveButton } from './remove-button'
import { useRecipeForm } from './use-recipe-form'
import { Input } from '@/components/common/input'
import { RECIPE_LIMITS } from '@/constants'
import type { SectionFieldProps } from './types'

/**
 * A section's heading in a list, its name to type in, like "For the sauce",
 * and a button that removes it, its rows joining the section above.
 */
export function SectionField({
  name,
  label,
  removeLabel,
  error,
  onRename,
  onNext,
  onRemove,
}: Readonly<SectionFieldProps>) {
  const { register } = useRecipeForm()

  return (
    <div className='mt-2'>
      <div className='flex items-center gap-1'>
        <Input
          name={name}
          register={register}
          registerOptions={{ onChange: event => onRename(event.target.value) }}
          aria-label={label}
          placeholder='Section name, like For the sauce'
          maxLength={RECIPE_LIMITS.section}
          // Shown under it instead, with the id the field points to
          error={error}
          hideError
          containerClassName='min-w-0 flex-1'
          className='font-semibold'
          // Enter, or a phone's return key, moves on to the section's first
          // row, rather than send the form
          enterKeyHint='next'
          onKeyDown={event => {
            if (event.key !== 'Enter' || isComposing(event)) return
            event.preventDefault()
            onNext()
          }}
        />
        <RemoveButton label={removeLabel} onClick={onRemove} />
      </div>
      {error && (
        <p id={`${name}-error`} className='text-xs text-danger italic'>
          {error}
        </p>
      )}
    </div>
  )
}
