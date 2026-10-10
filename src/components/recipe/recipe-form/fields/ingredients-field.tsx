import { Fragment, useId } from 'react'
import { Plus, X } from 'lucide-react'
import { useFieldArray } from 'react-hook-form'
import { SectionHeading } from './section-heading'
import { useRecipeForm } from './use-recipe-form'
import { Button, IconButton } from '@/components/common/button'
import { Input } from '@/components/common/input'

export function IngredientsField() {
  const headingId = useId()
  const {
    control,
    register,
    formState: { errors },
  } = useRecipeForm()
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'ingredients',
  })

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

        return (
          <Fragment key={field.id}>
            {field.section && field.section !== fields[index - 1]?.section && (
              <SectionHeading>{field.section}</SectionHeading>
            )}
            <div className='flex items-center gap-2'>
              <Input
                name={`ingredients.${index}.quantity`}
                register={register}
                aria-label={`Amount ${index + 1}`}
                placeholder='Amount'
                hideError
                width='auto'
                containerClassName='w-24 shrink-0 sm:w-32'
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
      <Button
        variant='ghost'
        size='sm'
        icon={Plus}
        className='-ml-3 self-start'
        onClick={() =>
          append({ quantity: '', name: '', section: fields.at(-1)?.section })
        }
      >
        Add ingredient
      </Button>
    </section>
  )
}
