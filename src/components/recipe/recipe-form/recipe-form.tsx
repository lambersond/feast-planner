import { useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ExternalLink, Save, X } from 'lucide-react'
import Image from 'next/image'
import { useSession } from 'next-auth/react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { FormTextArea, FormTextField } from './fields/form-text-field'
import { IngredientsField } from './fields/ingredients-field'
import { NumberField } from './fields/number-field'
import { StepsField } from './fields/steps-field'
import { TagsField } from './fields/tags-field'
import { Alert } from '@/components/common/alert'
import { Button, IconButton } from '@/components/common/button'
import { ModalFooter } from '@/components/common/modal'
import { Switch } from '@/components/common/switch'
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

/**
 * Reviews and edits a recipe before saving it, whether imported or saved.
 * Meant for a modal: the save buttons stay in view at its bottom.
 */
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
  const formRef = useRef<HTMLFormElement>(null)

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

  // Start keyboard and screen reader users at the top of the form, without
  // opening the on-screen keyboard on phones
  useEffect(() => {
    formRef.current?.focus({ preventScroll: true })
  }, [])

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
      ref={formRef}
      tabIndex={-1}
      aria-label='Recipe details'
      onSubmit={handleSubmit(save)}
      className='flex flex-col gap-6 outline-none'
      noValidate
    >
      {warnings.length > 0 && (
        <Alert tone='info'>
          {warnings.map(warning => (
            <p key={warning}>{warning}</p>
          ))}
        </Alert>
      )}

      {imageUrl && (
        <div className='relative aspect-video max-h-56 w-full overflow-hidden rounded-xl bg-slate-900'>
          <Image
            src={imageUrl}
            alt={title || 'Recipe photo'}
            fill
            sizes='(min-width: 768px) 640px, 100vw'
            className='object-cover'
          />
          <IconButton
            label='Remove photo'
            icon={X}
            variant='overlay'
            size='sm'
            className='absolute top-2 right-2'
            onClick={() => setValue('imageUrl', '', { shouldDirty: true })}
          />
        </div>
      )}

      <div className='flex flex-col gap-4'>
        <FormTextField control={control} name='title' label='Title' required />
        <FormTextArea
          control={control}
          name='description'
          label='Description'
          rows={2}
        />
        <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
          <NumberField control={control} name='prepTime' label='Prep (min)' />
          <NumberField control={control} name='cookTime' label='Cook (min)' />
          <NumberField control={control} name='totalTime' label='Total (min)' />
          <NumberField control={control} name='servings' label='Servings' />
        </div>
        <TagsField control={control} />
      </div>

      <IngredientsField control={control} />
      <StepsField control={control} />

      <Controller
        control={control}
        name='public'
        render={({ field }) => (
          <Switch
            label='Public'
            checked={field.value}
            onChange={field.onChange}
            disabled={!field.value && publicSlotsLeft === 0}
            description={
              publicSlotsLeft === 0 && !field.value
                ? `You already have ${MAX_PUBLIC_RECIPES} public recipes. Make one private to share this one.`
                : `Anyone with the link can view a public recipe. You can have up to ${MAX_PUBLIC_RECIPES}.`
            }
          />
        )}
      />

      {sourceUrl && (
        <p className='text-sm text-slate-400'>
          From{' '}
          <a
            href={sourceUrl}
            target='_blank'
            rel='noopener noreferrer'
            className='inline-flex items-center gap-1 text-sky-300 hover:underline'
          >
            {sourceName || siteOf(sourceUrl)}
            <ExternalLink className='size-3.5' />
          </a>
        </p>
      )}

      {saveError && <Alert tone='error'>{saveError}</Alert>}

      <ModalFooter>
        {onCancel && (
          <Button variant='secondary' onClick={onCancel}>
            {cancelLabel}
          </Button>
        )}
        <Button type='submit' icon={Save} loading={isSubmitting}>
          Save recipe
        </Button>
      </ModalFooter>
    </form>
  )
}
