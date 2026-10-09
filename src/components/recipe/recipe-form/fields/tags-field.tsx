import Autocomplete from '@mui/material/Autocomplete'
import TextField from '@mui/material/TextField'
import { Controller } from 'react-hook-form'
import { useRecipeTags } from '@/hooks/use-recipes'
import type { RecipeControl } from '../types'

/** Free-form tags, suggesting the ones already used on other recipes. */
export function TagsField({ control }: Readonly<{ control: RecipeControl }>) {
  const existingTags = useRecipeTags()

  return (
    <Controller
      control={control}
      name='tags'
      render={({ field, fieldState: { error } }) => (
        <Autocomplete
          multiple
          freeSolo
          filterSelectedOptions
          options={existingTags}
          value={field.value}
          onChange={(_event, tags) =>
            field.onChange([
              ...new Set(
                tags.map(tag => tag.trim().toLowerCase()).filter(Boolean),
              ),
            ])
          }
          onBlur={field.onBlur}
          renderInput={params => (
            <TextField
              {...params}
              inputRef={field.ref}
              label='Tags'
              placeholder='Add a tag and press Enter'
              error={Boolean(error)}
              helperText={
                error?.message ??
                'Used when picking meals, like dinner, soup or summer'
              }
            />
          )}
        />
      )}
    />
  )
}
