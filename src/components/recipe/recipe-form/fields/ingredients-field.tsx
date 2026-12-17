import {
  type ClipboardEvent,
  Fragment,
  type KeyboardEvent,
  useId,
  useRef,
} from 'react'
import { useFieldArray } from 'react-hook-form'
import { isComposing } from './keys'
import { ListActions } from './list-actions'
import { RemoveButton } from './remove-button'
import { RowMenu } from './row-menu'
import { SectionField } from './section-field'
import { useListRows } from './use-list-rows'
import { useListSections } from './use-list-sections'
import { useRecipeForm } from './use-recipe-form'
import { textKept } from './utils'
import { Input } from '@/components/common/input'
import { RECIPE_LIMITS } from '@/constants'
import { isEmptyIngredient } from '@/schemas/recipe-schema'
import { hasSeveralLines, ingredientsFromText } from '@/utils/recipe-lines'

const INGREDIENT = { one: 'ingredient', many: 'ingredients' }

// Where a row's typed into first, as when it's added
const firstField = (index: number) => `ingredients.${index}.quantity` as const

// Enter moves along the row, and never sends the form
function onEnter(then: VoidFunction) {
  return (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || isComposing(event)) return
    event.preventDefault()
    then()
  }
}

export function IngredientsField() {
  const headingId = useId()
  const listRef = useRef<HTMLElement>(null)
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
  // it. A row with something else in it keeps it, and the list goes after.
  const onPaste =
    (index: number, other: 'quantity' | 'name') =>
    (event: ClipboardEvent<HTMLInputElement>) => {
      const text = event.clipboardData.getData('text')
      if (!hasSeveralLines(text)) return
      event.preventDefault()
      const leftEmpty =
        !textKept(event.currentTarget).trim() &&
        !getValues(`ingredients.${index}.${other}`).trim()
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
    <section
      ref={listRef}
      aria-labelledby={headingId}
      className='flex flex-col gap-2'
    >
      <h3 id={headingId} className='text-lg font-bold text-text-primary'>
        Ingredients
      </h3>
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

        return (
          <Fragment key={field.id}>
            {heading && <SectionField {...heading} />}
            <div data-row className='flex items-center gap-2'>
              <Input
                name={amount}
                register={register}
                aria-label={`Amount ${index + 1}`}
                placeholder='Amount'
                // Shown under the row instead, with the id the input points to
                error={amountError}
                hideError
                width='none'
                // Emptying the amount can settle the row's missing ingredient
                registerOptions={{ deps: name }}
                containerClassName='w-24 shrink-0 sm:w-32'
                onKeyDown={onEnter(() => setFocus(name))}
                onPaste={onPaste(index, 'name')}
              />
              <Input
                name={name}
                register={register}
                aria-label={`Ingredient ${index + 1}`}
                placeholder='Ingredient'
                // Shown under the row instead, with the id the input points to
                error={error}
                hideError
                // An amount in the name, like "salt, to taste", can settle
                // the row's missing amount
                registerOptions={{ deps: amount }}
                containerClassName='min-w-0 flex-1'
                onKeyDown={onEnter(() => next(index))}
                onPaste={onPaste(index, 'quantity')}
              />
              {/* No taller than the inputs, so the row's no taller for it */}
              <div className='mt-0.5 flex shrink-0 items-center'>
                <RowMenu
                  noun={INGREDIENT}
                  label={`More for ingredient ${index + 1}`}
                  {...sections.menu(index)}
                />
                <RemoveButton
                  label={`Remove ingredient ${index + 1}`}
                  onClick={() => remove(index)}
                />
              </div>
            </div>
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
        addLabel='Add ingredient'
        onAdd={() => sections.addAt(fields.length, fields.length - 1)}
        severalLabel='One ingredient per line'
        severalPlaceholder={
          '2 cups flour\n1 tsp salt\nFor the sauce:\n3 tbsp butter'
        }
        onAddSeveral={addSeveral}
        onAddSection={sections.addSection}
        status={rows.status}
      />
    </section>
  )
}
