import { type SubmitEvent, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ExternalLink } from 'lucide-react'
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
import { FormFooter } from './form-footer'
import { PartPanel } from './part-panel'
import { PartTabs } from './part-tabs'
import { usePartTabs } from './use-part-tabs'
import { useSaveRecipe } from './use-save-recipe'
import { partsToCheck, partsWithErrors, warningsFor } from './utils'
import { Input, TextArea } from '@/components/common'
import {
  measuredRecipeFormSchema,
  type RecipeData,
  type RecipeFormInput,
  recipeFormSchema,
} from '@/schemas/recipe-schema'
import type { RecipeFormProps } from './types'

// The five numbers: three across a phone, then two, and all five in a row on
// a computer
const THIRD = 'col-span-2 sm:col-span-1'
const HALF = 'col-span-3 sm:col-span-1'

/**
 * Reviews and edits a recipe before saving it, whether imported or saved, in
 * a tab for each part: Details, Ingredients and Steps. Each import note
 * shows on the tab it's about. Meant for a modal it fills: the tabs stay at
 * its top and the Save bar at its bottom, with the tab shown scrolling
 * between them.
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
  // Lines typed in Add several but not added yet, by panel
  const [pendingLines] = useState(() => new Set<VoidFunction>())

  // Its rows' sections keyed, so each heading stays put as it's named
  const [keyedValues] = useState<RecipeFormInput>(() => ({
    ...defaultValues,
    ingredients: withSectionKeys(defaultValues.ingredients),
    steps: withSectionKeys(defaultValues.steps),
  }))

  // Its own focus would go to the field registered first, even on a hidden
  // tab, so the tabs show the first error instead
  const form = useForm<RecipeFormInput, unknown, RecipeData>({
    resolver: zodResolver(
      requireAmounts ? measuredRecipeFormSchema : recipeFormSchema,
    ),
    defaultValues: keyedValues,
    shouldFocusError: false,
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
  const tabs = usePartTabs({ setFocus, focusTitle })
  const toCheck = partsToCheck(warnings, tabs.seen, partsWithErrors(errors))
  // A photo that wasn't added says so with it, on Details
  const {
    save,
    saveError,
    picked,
    photoError,
    preparing,
    setPreparing,
    pickPhoto,
    removePhoto,
  } = useSaveRecipe(recipeId, onSaved, () => tabs.choose('details'))

  // Lines left in Add several are added first, so they're saved too
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    addPendingLines(pendingLines)
    return handleSubmit(save, tabs.showFirstError)(event)
  }

  return (
    <FormProvider {...form}>
      <PendingLinesContext.Provider value={pendingLines}>
        {/* Its own layout, filling the modal, rather than the common Form's */}
        <form
          onSubmit={submit}
          noValidate
          className='flex min-h-0 flex-1 flex-col'
        >
          <PartTabs
            ref={tabs.tabsRef}
            id={tabs.id}
            chosen={tabs.chosen}
            onChoose={tabs.choose}
            toCheck={toCheck}
          />

          <div
            ref={tabs.scrollRef}
            className='min-h-0 flex-1 overflow-y-auto overscroll-contain p-3'
          >
            <PartPanel
              id={tabs.id}
              part='details'
              shown={tabs.chosen === 'details'}
              notes={warningsFor(warnings, 'details')}
            >
              <div className='flex flex-col gap-1'>
                {/* The photo beside the title and description on a computer,
                    in a column as wide as the photo field makes itself, and
                    above them on a phone. Its buttons, with no error line
                    under them, keep clear of the numbers. */}
                <div className='flex flex-col gap-6 sm:mb-2 sm:grid sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-5'>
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
                      // Enter, or a phone's return key, moves on to the
                      // description: the title is the first thing typed into
                      // a new recipe, and saving it then would save a recipe
                      // with nothing else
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
                  </div>
                </div>
                <div className='grid grid-cols-6 gap-x-3 sm:grid-cols-5'>
                  <div className={THIRD}>
                    <NumberField name='prepTime' label='Prep (min)' />
                  </div>
                  <div className={THIRD}>
                    <NumberField name='cookTime' label='Cook (min)' />
                  </div>
                  <div className={THIRD}>
                    <NumberField name='totalTime' label='Total (min)' />
                  </div>
                  <div className={HALF}>
                    <NumberField name='servings' label='Servings' />
                  </div>
                  <div className={HALF}>
                    <NumberField name='calories' label='Calories each' />
                  </div>
                </div>
                <TagsField />
              </div>

              {/* Where it's from, and who can view it, under a line. Left out
                  when there's neither: another member's recipe, with no
                  link. */}
              <div className='flex flex-col gap-2 border-t border-border-light pt-4 empty:hidden'>
                {sourceUrl && (
                  <p className='text-sm text-text-secondary'>
                    From{' '}
                    <a
                      href={sourceUrl}
                      target='_blank'
                      rel='noopener noreferrer'
                      // Tall enough to tap, though it sits in a line of text
                      className='inline-flex min-h-11 items-center gap-1 text-primary hover:underline'
                    >
                      {sourceName || siteOf(sourceUrl)}
                      <ExternalLink className='size-3.5' />
                    </a>
                  </p>
                )}
                <PublicField
                  recipeId={recipeId}
                  editAs={editAs}
                  imported={imported}
                  sharedBy={sharedBy}
                />
              </div>
            </PartPanel>

            <PartPanel
              id={tabs.id}
              part='ingredients'
              shown={tabs.chosen === 'ingredients'}
              notes={warningsFor(warnings, 'ingredients')}
            >
              <IngredientsField recipeId={recipeId} />
            </PartPanel>

            <PartPanel
              id={tabs.id}
              part='steps'
              shown={tabs.chosen === 'steps'}
              notes={warningsFor(warnings, 'steps')}
            >
              <StepsField />
            </PartPanel>
          </div>

          <FormFooter
            saveError={saveError}
            onCancel={onCancel}
            cancelLabel={cancelLabel}
            saving={isSubmitting}
            preparing={preparing}
          />
        </form>
      </PendingLinesContext.Provider>
    </FormProvider>
  )
}
