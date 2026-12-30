import { type ClipboardEvent, Fragment, useRef } from 'react'
import { useFieldArray } from 'react-hook-form'
import { IngredientSwaps } from './ingredient-swaps'
import { onEnter } from './keys'
import { ListActions } from './list-actions'
import { RowMenu } from './row-menu'
import { RowSwapIdeas } from './row-swap-ideas'
import { SectionField } from './section-field'
import { useIngredientSwaps } from './use-ingredient-swaps'
import { useListRows } from './use-list-rows'
import { useListSections } from './use-list-sections'
import { useRecipeForm } from './use-recipe-form'
import { useRowSwapIdeas } from './use-row-swap-ideas'
import { textKept } from './utils'
import { Input } from '@/components/common/input'
import { RECIPE_LIMITS } from '@/constants'
import { isEmptyIngredient } from '@/schemas/recipe-schema'
import { hasSeveralLines, ingredientsFromText } from '@/utils/recipe-lines'
import type { IngredientsFieldProps } from './types'

const INGREDIENT = { one: 'ingredient', many: 'ingredients' }

// Where a row's typed into first, as when it's added
const firstField = (index: number) => `ingredients.${index}.quantity` as const

export function IngredientsField({
  recipeId,
}: Readonly<IngredientsFieldProps>) {
  const listRef = useRef<HTMLDivElement>(null)
  const {
    control,
    register,
    getValues,
    setFocus,
    formState: { errors },
  } = useRecipeForm()
  const { fields, insert, move, remove } = useFieldArray({
    control,
    name: 'ingredients',
  })
  const rows = useListRows({
    rows: () => getValues('ingredients'),
    remove,
    insert,
    isEmpty: isEmptyIngredient,
    limit: RECIPE_LIMITS.ingredients,
    firstField,
    noun: INGREDIENT,
    listRef,
  })
  const sections = useListSections({
    name: 'ingredients',
    noun: INGREDIENT,
    limit: RECIPE_LIMITS.ingredients,
    listRef,
    addRow: (index, section, options) =>
      insert(index, { quantity: '', name: '', ...section }, options),
    move,
    firstField,
    say: rows.say,
  })
  const swaps = useIngredientSwaps(listRef, rows.say)
  const ideas = useRowSwapIdeas({ recipeId, listRef })

  // On to the next row's amount, adding a row unless the next is empty
  const next = (index: number) => {
    const following = getValues(`ingredients.${index + 1}`)
    if (following && isEmptyIngredient(following)) {
      setFocus(firstField(index + 1))
      return
    }
    sections.addAt(index + 1, index)
  }

  // A list pasted into a row fills it if it's empty, and adds the rest after
  // it. A row with something else in it, a swap too, keeps it, and the list
  // goes after.
  const onPaste =
    (index: number, other: 'quantity' | 'name') =>
    (event: ClipboardEvent<HTMLInputElement>) => {
      const text = event.clipboardData.getData('text')
      if (!hasSeveralLines(text)) return
      event.preventDefault()
      const leftEmpty =
        !textKept(event.currentTarget).trim() &&
        !getValues(`ingredients.${index}.${other}`).trim() &&
        swaps.countOf(index) === 0
      const { section } = sections.sectionOf(index)
      rows.addFrom(
        index,
        sections.keyed(ingredientsFromText(text, section), index),
        leftEmpty,
      )
      sections.tidy()
    }

  // Lines typed or pasted in Add several go after the last ingredient, in
  // its section
  const addSeveral = (text: string) => {
    const last = fields.length - 1
    const { section } = sections.sectionOf(last)
    return rows.addAtEnd(
      sections.keyed(ingredientsFromText(text, section), last),
    )
  }

  return (
    // Named by the tab it's on
    <div ref={listRef} className='flex flex-col gap-2'>
      {fields.length === 0 && (
        <p className='text-sm text-text-secondary italic'>
          No ingredients yet.
        </p>
      )}
      {fields.map((field, index) => {
        const name = `ingredients.${index}.name` as const
        const amount = firstField(index)
        const rowErrors = errors.ingredients?.[index]
        const error = rowErrors?.name?.message
        const amountError = rowErrors?.quantity?.message
        const heading = sections.heading(index)
        const swapCount = swaps.countOf(index)
        const ideasOpen = recipeId !== undefined && ideas.isOpen(field.id)

        return (
          <Fragment key={field.id}>
            {heading && <SectionField {...heading} />}
            <div data-row className='flex items-start gap-2'>
              {/* The amount beside the ingredient where they both fit, and
                  above it on a phone, so neither's squeezed */}
              <div className='flex min-w-0 flex-1 flex-wrap gap-x-2'>
                <Input
                  name={amount}
                  register={register}
                  aria-label={`Amount ${index + 1}`}
                  placeholder='Amount'
                  // Shown under the row, with the id the input points to
                  error={amountError}
                  hideError
                  width='none'
                  // Emptying the amount can settle the row's missing ingredient
                  registerOptions={{ deps: name }}
                  containerClassName='min-w-0 flex-[1_1_148px]'
                  onKeyDown={onEnter(() => setFocus(name))}
                  onPaste={onPaste(index, 'name')}
                />
                <Input
                  name={name}
                  register={register}
                  aria-label={`Ingredient ${index + 1}`}
                  placeholder='Ingredient'
                  // Shown under the row, with the id the input points to
                  error={error}
                  hideError
                  // An amount in the name, like "salt, to taste", can settle
                  // the row's missing amount
                  registerOptions={{ deps: amount }}
                  containerClassName='min-w-0 flex-[999_1_200px]'
                  onKeyDown={onEnter(() => next(index))}
                  onPaste={onPaste(index, 'quantity')}
                />
              </div>
              {/* Level with the first input, and no taller, so the row's no
                  taller for it */}
              <div className='mt-0.5 flex shrink-0 items-center'>
                <RowMenu
                  noun={INGREDIENT}
                  label={`More for ingredient ${index + 1}`}
                  {...sections.menu(index)}
                  onAddSwap={swaps.adder(index)}
                  onSwapIdeas={ideas.opener(index, field.id)}
                  onRemove={() => rows.removeAt(index, getValues(name))}
                />
              </div>
            </div>
            {swapCount > 0 && (
              <IngredientSwaps
                index={index}
                count={swapCount}
                onNext={() => next(index)}
                onRemove={swap => swaps.remove(index, swap)}
              />
            )}
            {ideasOpen && (
              <RowSwapIdeas
                recipeId={recipeId}
                index={index}
                answers={ideas.answers}
                onAdd={swap => swaps.addSwap(index, swap)}
                onClose={() => ideas.close(index)}
              />
            )}
            {amountError && (
              <p id={`${amount}-error`} className='text-xs text-danger italic'>
                {amountError}
              </p>
            )}
            {error && (
              <p id={`${name}-error`} className='text-xs text-danger italic'>
                {error}
              </p>
            )}
          </Fragment>
        )
      })}
      <ListActions
        noun={INGREDIENT}
        oneLabel='Ingredient'
        onAdd={() => sections.addAt(fields.length, fields.length - 1)}
        severalLabel='One ingredient per line'
        severalPlaceholder={
          '2 cups flour\n1 tsp salt\nFor the sauce:\n3 tbsp butter'
        }
        onAddSeveral={addSeveral}
        onAddSection={sections.addSection}
        status={rows.status}
      />
    </div>
  )
}
