import { Controller, type FieldPath } from 'react-hook-form'
import {
  TextArea,
  type TextAreaProps,
  TextField,
  type TextFieldProps,
} from '@/components/common/text-field'
import type { RecipeControl } from '../types'
import type { RecipeInput } from '@/schemas/recipe-schema'

type BoundProps = {
  control: RecipeControl
  name: FieldPath<RecipeInput>
}

type Unbound = 'name' | 'value' | 'onChange' | 'onBlur' | 'error' | 'ref'

/** A text input bound to the recipe form, showing its validation error. */
export function FormTextField({
  control,
  name,
  ...props
}: Readonly<BoundProps & Omit<TextFieldProps, Unbound>>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, ...field }, fieldState: { error } }) => (
        <TextField
          {...props}
          {...field}
          value={(value as string | undefined) ?? ''}
          error={error?.message}
        />
      )}
    />
  )
}

/** A multi-line text box bound to the recipe form. */
export function FormTextArea({
  control,
  name,
  ...props
}: Readonly<BoundProps & Omit<TextAreaProps, Unbound>>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, ...field }, fieldState: { error } }) => (
        <TextArea
          {...props}
          {...field}
          value={(value as string | undefined) ?? ''}
          error={error?.message}
        />
      )}
    />
  )
}
