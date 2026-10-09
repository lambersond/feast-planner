import { Controller } from 'react-hook-form'
import { TextField } from '@/components/common/text-field'
import type { RecipeControl } from '../types'

type NumberFieldProps = {
  control: RecipeControl
  name: 'prepTime' | 'cookTime' | 'totalTime' | 'servings'
  label: string
}

/** A whole-number field where 0 means "not set" and shows as empty. */
export function NumberField({ control, name, label }: NumberFieldProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <TextField
          label={label}
          type='number'
          inputMode='numeric'
          min={0}
          step={1}
          name={field.name}
          ref={field.ref}
          value={field.value || ''}
          onChange={event =>
            field.onChange(
              event.target.value === '' ? 0 : Number(event.target.value),
            )
          }
          onBlur={field.onBlur}
          error={error?.message}
        />
      )}
    />
  )
}
