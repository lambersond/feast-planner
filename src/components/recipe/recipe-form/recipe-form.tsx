import { type SubmitEvent, useEffect, useRef, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ExternalLink, Save } from 'lucide-react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { siteOf } from '../utils/source-site'
import { IngredientsField } from './fields/ingredients-field'
import { isComposing } from './fields/keys'
import { NumberField } from './fields/number-field'
import { addPendingLines, PendingLinesContext } from './fields/pending-lines'
import { PhotoField } from './fields/photo-field'
import { PublicField } from './fields/public-field'
import { StepsField } from './fields/steps-field'
import { TagsField } from './fields/tags-field'
import { withSectionKeys } from './fields/utils'
import { useSaveRecipe } from './use-save-recipe'
import {
  Alert,
  Button,
  Form,
  Input,
  ModalFooter,
  TextArea,
} from '@/components/common'
import {
  measuredRecipeFormSchema,
  type RecipeData,
  type RecipeFormInput,
  recipeFormSchema,
} from '@/schemas/recipe-schema'
import type { RecipeFormProps } from './types'

/**
 * Reviews and edits a recipe before saving it, whether imported or saved.
 * Meant for a modal: the save buttons stay in view at its bottom.
 */
export function RecipeForm({
  defaultValues,
  recipeId,
  editAs,
  imported,
  sharedBy,
  warnings = [],
  photosRead,
  onSaved,
  onCancel,
  cancelLabel = 'Cancel',
  focusTitle = false,
  requireAmounts = false,
}: Readonly<RecipeFormProps>) {
  const {
    save,
    saveError,
    picked,
    photoError,
    preparing,
    setPreparing,
    pickPhoto,
    removePhoto,
  } = useSaveRecipe(recipeId, onSaved)
  const contentRef = useRef<HTMLDivElement>(null)
  // Lines typed in Add several but not added yet, by panel
  const [pendingLines] = useState(() => new Set<VoidFunction>())

  // Its rows' sections keyed, so each heading stays put as it's named
  const [keyedValues] = useState<RecipeFormInput>(() => ({
    ...defaultValues,
    ingredients: withSectionKeys(defaultValues.ingredients),
    steps: withSectionKeys(defaultValues.steps),
  }))

  const form = useForm<RecipeFormInput, unknown, RecipeData>({
    resolver: zodResolver(
      requireAmounts ? measuredRecipeFormSchema : recipeFormSchema,
    ),
    defaultValues: keyedValues,
  })
  const {
    control,
    handleSubmit,
    register,
    setFocus,
    formState: { errors, isSubmitting },
  } = form
  const [sourceUrl, sourceName] = useWatch({
    control,
    name: ['sourceUrl', 'sourceName'],
  })

  // Start keyboard and screen reader users at the top of the form, without
  // opening the on-screen keyboard on phones, and show it from there, with
  // its warnings, however far down what it replaced in the modal, such as a
  // recipe pasted under "Add a recipe", was scrolled. A recipe being written
  // from scratch starts at its title instead, ready to type.
  useEffect(() => {
    if (focusTitle) {
      setFocus('title')
      return
    }
    contentRef.current?.focus({ preventScroll: true })
    contentRef.current?.scrollIntoView({ block: 'start' })
  }, [focusTitle, setFocus])

  // Lines left in Add several are added first, so they're saved too
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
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
            // Where it would be unscrolled, below the modal's padding
            className='flex scroll-mt-3 flex-col gap-6 outline-none'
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
              onPick={pickPhoto}
              onRemove={removePhoto}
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

            <PublicField
              recipeId={recipeId}
              editAs={editAs}
              imported={imported}
              sharedBy={sharedBy}
            />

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
