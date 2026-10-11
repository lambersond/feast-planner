import { Controller } from 'react-hook-form'
import { useRecipeForm } from './use-recipe-form'
import { Input } from '@/components/common/input'

type NumberFieldProps = {
  name: 'prepTime' | 'cookTime' | 'totalTime' | 'servings' | 'calories'
  label: string
}

/** A whole-number field where 0 means "not set" and shows as empty. */
export function NumberField({ name, label }: NumberFieldProps) {
  const { control } = useRecipeForm()

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <Input
          ref={field.ref}
          name={name}
          label={label}
          type='number'
          inputMode='numeric'
          min={0}
          step={1}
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
