import { type ClipboardEvent, Fragment, type KeyboardEvent, useId } from 'react'
import { X } from 'lucide-react'
import { useFieldArray } from 'react-hook-form'
import { isComposing } from './keys'
import { ListActions } from './list-actions'
import { SectionHeading } from './section-heading'
import { useListRows } from './use-list-rows'
import { useRecipeForm } from './use-recipe-form'
import { sectionStartedBy, textKept } from './utils'
import { IconButton } from '@/components/common/button'
import { Input } from '@/components/common/input'
import { RECIPE_LIMITS } from '@/constants'
import { isEmptyIngredient } from '@/schemas/recipe-schema'
import { hasSeveralLines, ingredientsFromText } from '@/utils/recipe-lines'

const INGREDIENT = { one: 'ingredient', many: 'ingredients' }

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
  const {
    control,
    register,
    getValues,
    setFocus,
    formState: { errors },
  } = useRecipeForm()
  const { fields, append, insert, remove } = useFieldArray({
    control,
    name: 'ingredients',
  })
  const rows = useListRows({
    rows: () => getValues('ingredients'),
    remove,
    insert,
    isEmpty: isEmptyIngredient,
    limit: RECIPE_LIMITS.ingredients,
    firstField: index => `ingredients.${index}.quantity`,
    noun: INGREDIENT,
  })

  const sectionOf = (index: number) => getValues(`ingredients.${index}.section`)

  // On to the next row's amount, adding a row unless the next is empty
  const next = (index: number) => {
    const following = getValues(`ingredients.${index + 1}`)
    const focusName = `ingredients.${index + 1}.quantity` as const
    if (following && isEmptyIngredient(following)) {
      setFocus(focusName)
      return
    }
    insert(
      index + 1,
      { quantity: '', name: '', section: sectionOf(index) },
      { focusName },
    )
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
      rows.addFrom(
        index,
        ingredientsFromText(text, sectionOf(index)),
        leftEmpty,
      )
    }

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-2'>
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
        const error = errors.ingredients?.[index]?.name?.message
        const section = sectionStartedBy(fields, index)

        return (
          <Fragment key={field.id}>
            {section && <SectionHeading>{section}</SectionHeading>}
            <div className='flex items-center gap-2'>
              <Input
                name={`ingredients.${index}.quantity`}
                register={register}
                aria-label={`Amount ${index + 1}`}
                placeholder='Amount'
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
                containerClassName='min-w-0 flex-1'
                onKeyDown={onEnter(() => next(index))}
                onPaste={onPaste(index, 'quantity')}
              />
              <IconButton
                icon={X}
                label={`Remove ingredient ${index + 1}`}
                intent='normal'
                className='mt-1'
                onClick={() => remove(index)}
              />
            </div>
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
        onAdd={() =>
          append({ quantity: '', name: '', section: fields.at(-1)?.section })
        }
        severalLabel='One ingredient per line'
        severalPlaceholder={
          '2 cups flour\n1 tsp salt\nFor the sauce:\n3 tbsp butter'
        }
        onAddSeveral={text =>
          rows.addAtEnd(ingredientsFromText(text, rows.endSection()))
        }
        status={rows.status}
      />
    </section>
  )
}
