import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ExternalLink, Save } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { IngredientsField } from './fields/ingredients-field'
import { isComposing } from './fields/keys'
import { NumberField } from './fields/number-field'
import { addPendingLines, PendingLinesContext } from './fields/pending-lines'
import { PhotoField } from './fields/photo-field'
import { StepsField } from './fields/steps-field'
import { TagsField } from './fields/tags-field'
import {
  Alert,
  Button,
  Form,
  Input,
  ModalFooter,
  Switch,
  TextArea,
} from '@/components/common'
import { MAX_PUBLIC_RECIPES } from '@/constants'
import { usePublicRecipeCount } from '@/hooks/use-recipes'
import {
  type RecipeData,
  type RecipeDetail,
  type RecipeInput,
  recipeFormSchema,
} from '@/schemas/recipe-schema'
import {
  PhotoUploadError,
  type PickedPhoto,
  uploadRecipePhoto,
} from '@/utils/recipe-photo'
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
  photosRead,
  onSaved,
  onCancel,
  cancelLabel = 'Cancel',
  focusTitle = false,
}: Readonly<RecipeFormProps>) {
  const { data: session } = useSession()
  const otherPublicRecipes = usePublicRecipeCount(session?.user?.id, recipeId)
  const [saveError, setSaveError] = useState<string>()
  const [picked, setPicked] = useState<PickedPhoto>()
  // Why the photo picked wasn't added, shown with it
  const [photoError, setPhotoError] = useState<string>()
  const [preparing, setPreparing] = useState(false)
  const saving = useRef<AbortController>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const publicHintId = useId()
  // Lines typed in Add several but not added yet, by panel
  const [pendingLines] = useState(() => new Set<VoidFunction>())

  const form = useForm<RecipeInput, unknown, RecipeData>({
    resolver: zodResolver(recipeFormSchema),
    defaultValues,
  })
  const {
    control,
    handleSubmit,
    register,
    setFocus,
    formState: { errors, isSubmitting },
  } = form
  const [sourceUrl, sourceName, isPublic] = useWatch({
    control,
    name: ['sourceUrl', 'sourceName', 'public'],
  })

  // Start keyboard and screen reader users at the top of the form, without
  // opening the on-screen keyboard on phones. A recipe being written from
  // scratch starts at its title instead, ready to type.
  useEffect(() => {
    if (focusTitle) setFocus('title')
    else contentRef.current?.focus({ preventScroll: true })
  }, [focusTitle, setFocus])

  // Closed while it saves, with Cancel, Start over or the modal's Close, the
  // form stops: a photo still being sent doesn't save the recipe after all
  useEffect(() => () => saving.current?.abort(), [])

  const publicSlotsLeft = Math.max(MAX_PUBLIC_RECIPES - otherPublicRecipes, 0)
  const publicLocked = !isPublic && publicSlotsLeft === 0

  const save = async (recipe: RecipeData) => {
    // Not without the photo just picked, which isn't ready yet
    if (preparing) return
    setSaveError(undefined)
    setPhotoError(undefined)
    const controller = new AbortController()
    saving.current = controller
    const { signal } = controller
    try {
      // A photo picked goes first, so the recipe saves with its address
      let { imageUrl } = recipe
      if (picked) {
        imageUrl = picked.url ?? (await uploadRecipePhoto(picked, signal))
        if (signal.aborted) return
        // Sent once: trying again after the recipe fails to save reuses it.
        // Its preview stays, as showing the kept copy would cost an image
        // optimization nobody sees
        if (!picked.url) setPicked({ ...picked, url: imageUrl })
      }

      const response = await fetch(
        recipeId ? `/api/recipe/${recipeId}` : '/api/recipe',
        {
          method: recipeId ? 'PUT' : 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...recipe, imageUrl }),
          // Not stopped once it's sent, as the server saves it even so
        },
      )
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (signal.aborted) return
        setSaveError(body.message ?? "The recipe couldn't be saved. Try again.")
        return
      }
      // Even once the form's closed, so the lists and drafts show it's saved
      onSaved(body as RecipeDetail)
    } catch (error) {
      if (signal.aborted) return
      // Nothing's saved, and a photo that wasn't added is still there to try
      if (error instanceof PhotoUploadError) setPhotoError(error.message)
      else setSaveError("The recipe couldn't be saved. Check your connection.")
    }
  }

  // Lines left in Add several are added first, so they're saved too
  const submit = (event: FormEvent<HTMLFormElement>) => {
    addPendingLines(pendingLines)
    return handleSubmit(save)(event)
  }

  return (
    <FormProvider {...form}>
      <PendingLinesContext.Provider value={pendingLines}>
        <Form onSubmit={submit} noValidate>
          <div
            ref={contentRef}
            tabIndex={-1}
            role='group'
            aria-label='Recipe details'
            className='flex flex-col gap-6 outline-none'
          >
            {warnings.length > 0 && (
              <Alert tone='info'>
                {warnings.map(warning => (
                  <p key={warning}>{warning}</p>
                ))}
              </Alert>
            )}

            <PhotoField
              picked={picked}
              photosRead={photosRead}
              onPick={photo => {
                setPhotoError(undefined)
                setPicked(photo)
              }}
              onRemove={() => {
                setPhotoError(undefined)
                setPicked(undefined)
              }}
              onPreparing={setPreparing}
              uploadError={photoError}
              disabled={isSubmitting}
            />

            <div className='flex flex-col gap-1'>
              <Input
                name='title'
                label='Title'
                required
                register={register}
                error={errors.title?.message}
                // Enter, or a phone's return key, moves on to the description:
                // the title is the first thing typed into a new recipe, and
                // saving it then would save a recipe with nothing else
                enterKeyHint='next'
                onKeyDown={event => {
                  if (event.key !== 'Enter' || isComposing(event)) return
                  event.preventDefault()
                  setFocus('description')
                }}
              />
              <TextArea
                name='description'
                label='Description'
                rows={2}
                register={register}
                error={errors.description?.message}
                className='max-h-80 field-sizing-content'
              />
              <div className='grid grid-cols-2 gap-x-3 sm:grid-cols-5'>
                <NumberField name='prepTime' label='Prep (min)' />
                <NumberField name='cookTime' label='Cook (min)' />
                <NumberField name='totalTime' label='Total (min)' />
                <NumberField name='servings' label='Servings' />
                <NumberField name='calories' label='Calories each' />
              </div>
              <TagsField />
            </div>

            <IngredientsField />
            <StepsField />

            <div className='flex flex-col gap-1'>
              <Switch
                name='public'
                label='Public'
                role='switch'
                register={register}
                disabled={publicLocked}
                aria-describedby={publicHintId}
              />
              <p id={publicHintId} className='text-xs text-text-secondary'>
                {publicLocked
                  ? `You already have ${MAX_PUBLIC_RECIPES} public recipes. Make one private to share this one.`
                  : `Anyone with the link can view a public recipe. You can have up to ${MAX_PUBLIC_RECIPES}.`}
              </p>
            </div>

            {sourceUrl && (
              <p className='text-sm text-text-secondary'>
                From{' '}
                <a
                  href={sourceUrl}
                  target='_blank'
                  rel='noopener noreferrer'
                  className='inline-flex items-center gap-1 text-primary hover:underline'
                >
                  {sourceName || siteOf(sourceUrl)}
                  <ExternalLink className='size-3.5' />
                </a>
              </p>
            )}

            {saveError && <Alert tone='error'>{saveError}</Alert>}
          </div>

          <ModalFooter>
            {onCancel && (
              <Button variant='secondary' onClick={onCancel}>
                {cancelLabel}
              </Button>
            )}
            <Button
              type='submit'
              icon={Save}
              loading={isSubmitting}
              disabled={preparing}
            >
              Save recipe
            </Button>
          </ModalFooter>
        </Form>
      </PendingLinesContext.Provider>
    </FormProvider>
  )
}
