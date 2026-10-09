import TextField, { type TextFieldProps } from '@mui/material/TextField'
import { Controller, type FieldPath } from 'react-hook-form'
import type { RecipeControl } from '../types'
import type { RecipeInput } from '@/schemas/recipe-schema'

type FormTextFieldProps = Omit<
  TextFieldProps,
  'name' | 'value' | 'onChange' | 'onBlur' | 'error' | 'inputRef'
> & {
  control: RecipeControl
  name: FieldPath<RecipeInput>
}

/** A text field bound to the recipe form, showing its validation error. */
export function FormTextField({
  control,
  name,
  helperText,
  ...props
}: FormTextFieldProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { ref, value, ...field }, fieldState: { error } }) => (
        <TextField
          {...props}
          {...field}
          value={value ?? ''}
          inputRef={ref}
          error={Boolean(error)}
          helperText={error?.message ?? helperText}
        />
      )}
    />
  )
}
