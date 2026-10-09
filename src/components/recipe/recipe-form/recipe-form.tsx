import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import Close from '@mui/icons-material/Close'
import Save from '@mui/icons-material/Save'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormHelperText from '@mui/material/FormHelperText'
import IconButton from '@mui/material/IconButton'
import MuiLink from '@mui/material/Link'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import Image from 'next/image'
import { useSession } from 'next-auth/react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { FormTextField } from './fields/form-text-field'
import { IngredientsField } from './fields/ingredients-field'
import { NumberField } from './fields/number-field'
import { StepsField } from './fields/steps-field'
import { TagsField } from './fields/tags-field'
import { MAX_PUBLIC_RECIPES } from '@/constants'
import { usePublicRecipeCount } from '@/hooks/use-recipes'
import {
  type RecipeData,
  type RecipeDetail,
  type RecipeInput,
  recipeSchema,
} from '@/schemas/recipe-schema'
import type { RecipeFormProps } from './types'

function siteOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Reviews and edits a recipe before saving it, whether imported or saved. */
export function RecipeForm({
  defaultValues,
  recipeId,
  warnings = [],
  onSaved,
  onCancel,
  cancelLabel = 'Cancel',
}: Readonly<RecipeFormProps>) {
  const { data: session } = useSession()
  const otherPublicRecipes = usePublicRecipeCount(session?.user?.id, recipeId)
  const [saveError, setSaveError] = useState<string>()

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<RecipeInput, unknown, RecipeData>({
    resolver: zodResolver(recipeSchema),
    defaultValues,
  })
  const [imageUrl, sourceUrl, sourceName, title] = useWatch({
    control,
    name: ['imageUrl', 'sourceUrl', 'sourceName', 'title'],
  })

  const publicSlotsLeft = Math.max(MAX_PUBLIC_RECIPES - otherPublicRecipes, 0)

  const save = async (recipe: RecipeData) => {
    setSaveError(undefined)
    try {
      const response = await fetch(
        recipeId ? `/api/recipe/${recipeId}` : '/api/recipe',
        {
          method: recipeId ? 'PUT' : 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(recipe),
        },
      )
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setSaveError(body.message ?? "The recipe couldn't be saved. Try again.")
        return
      }
      onSaved(body as RecipeDetail)
    } catch {
      setSaveError("The recipe couldn't be saved. Check your connection.")
    }
  }

  return (
    <form
      onSubmit={handleSubmit(save)}
      className='flex flex-col gap-5'
      noValidate
    >
      {warnings.length > 0 && (
        <Alert severity='info'>
          {warnings.map(warning => (
            <p key={warning}>{warning}</p>
          ))}
        </Alert>
      )}

      {imageUrl && (
        <div className='relative h-56 w-full overflow-hidden rounded-lg'>
          <Image
            src={imageUrl}
            alt={title || 'Recipe photo'}
            fill
            sizes='(min-width: 768px) 50vw, 100vw'
            className='object-cover'
          />
          <IconButton
            aria-label='Remove photo'
            className='absolute top-2 right-2 bg-black/50'
            onClick={() => setValue('imageUrl', '', { shouldDirty: true })}
          >
            <Close />
          </IconButton>
        </div>
      )}

      <FormTextField control={control} name='title' label='Title' required />
      <FormTextField
        control={control}
        name='description'
        label='Description'
        multiline
        minRows={2}
      />

      <div className='grid grid-cols-2 md:grid-cols-4 gap-3'>
        <NumberField control={control} name='prepTime' label='Prep (min)' />
        <NumberField control={control} name='cookTime' label='Cook (min)' />
        <NumberField control={control} name='totalTime' label='Total (min)' />
        <NumberField control={control} name='servings' label='Servings' />
      </div>

      <TagsField control={control} />
      <IngredientsField control={control} />
      <StepsField control={control} />

      <Controller
        control={control}
        name='public'
        render={({ field }) => (
          <div>
            <FormControlLabel
              label='Public'
              control={
                <Switch
                  checked={field.value}
                  onChange={(_event, checked) => field.onChange(checked)}
                  disabled={!field.value && publicSlotsLeft === 0}
                />
              }
            />
            <FormHelperText>
              {publicSlotsLeft === 0 && !field.value
                ? `You already have ${MAX_PUBLIC_RECIPES} public recipes. Make one private to share this one.`
                : `Anyone with the link can view a public recipe. You can have up to ${MAX_PUBLIC_RECIPES}.`}
            </FormHelperText>
          </div>
        )}
      />

      {sourceUrl && (
        <Typography variant='body2' color='textSecondary'>
          From{' '}
          <MuiLink href={sourceUrl} target='_blank' rel='noopener noreferrer'>
            {sourceName || siteOf(sourceUrl)}
          </MuiLink>
        </Typography>
      )}

      {saveError && <Alert severity='error'>{saveError}</Alert>}

      <div className='flex justify-end gap-2'>
        {onCancel && <Button onClick={onCancel}>{cancelLabel}</Button>}
        <Button
          type='submit'
          variant='contained'
          startIcon={<Save />}
          loading={isSubmitting}
        >
          Save recipe
        </Button>
      </div>
    </form>
  )
}
