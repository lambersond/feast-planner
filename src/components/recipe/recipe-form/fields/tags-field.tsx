import { Controller } from 'react-hook-form'
import { useRecipeForm } from './use-recipe-form'
import { TagInput } from '@/components/common/tag-input'
import { useRecipeTags } from '@/hooks/use-recipes'

/** Free-form tags, suggesting the ones already used on other recipes. */
export function TagsField() {
  const { control } = useRecipeForm()
  const existingTags = useRecipeTags()

  return (
    <Controller
      control={control}
      name='tags'
      render={({ field, fieldState: { error } }) => (
        <TagInput
          label='Tags'
          value={field.value}
          onChange={field.onChange}
          onBlur={field.onBlur}
          inputRef={field.ref}
          suggestions={existingTags}
          error={error?.message}
          hint='Used to pick meals, like dinner, soup or summer. Press Enter after each one.'
        />
      )}
    />
  )
}
