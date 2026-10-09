import { Fragment, useId } from 'react'
import { Plus, X } from 'lucide-react'
import { useFieldArray } from 'react-hook-form'
import { FormTextField } from './form-text-field'
import { SectionHeading } from './section-heading'
import { Button, IconButton } from '@/components/common/button'
import type { RecipeControl } from '../types'

export function IngredientsField({
  control,
}: Readonly<{ control: RecipeControl }>) {
  const headingId = useId()
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'ingredients',
  })

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-3'>
      <h3 id={headingId} className='text-base font-semibold'>
        Ingredients
      </h3>
      {fields.length === 0 && (
        <p className='text-sm text-slate-400'>No ingredients yet.</p>
      )}
      <div className='flex flex-col gap-2'>
        {fields.map((field, index) => (
          <Fragment key={field.id}>
            {field.section && field.section !== fields[index - 1]?.section && (
              <SectionHeading>{field.section}</SectionHeading>
            )}
            <div className='flex items-start gap-2'>
              <FormTextField
                control={control}
                name={`ingredients.${index}.quantity`}
                label={`Amount ${index + 1}`}
                hideLabel
                placeholder='Amount'
                compact
                className='w-24 shrink-0 sm:w-32'
              />
              <FormTextField
                control={control}
                name={`ingredients.${index}.name`}
                label={`Ingredient ${index + 1}`}
                hideLabel
                placeholder='Ingredient'
                compact
                className='flex-1'
              />
              <IconButton
                label={`Remove ingredient ${index + 1}`}
                icon={X}
                size='sm'
                variant='danger'
                className='mt-0.5'
                onClick={() => remove(index)}
              />
            </div>
          </Fragment>
        ))}
      </div>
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
