import TextField from '@mui/material/TextField'
import { Controller } from 'react-hook-form'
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
          size='small'
          value={field.value || ''}
          onChange={event =>
            field.onChange(
              event.target.value === '' ? 0 : Number(event.target.value),
            )
          }
          onBlur={field.onBlur}
          inputRef={field.ref}
          error={Boolean(error)}
          helperText={error?.message}
          slotProps={{ htmlInput: { min: 0, step: 1, inputMode: 'numeric' } }}
        />
      )}
    />
  )
}
