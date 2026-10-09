import { Fragment, useId } from 'react'
import { Plus, X } from 'lucide-react'
import { useFieldArray } from 'react-hook-form'
import { FormTextArea } from './form-text-field'
import { SectionHeading } from './section-heading'
import { Button, IconButton } from '@/components/common/button'
import type { RecipeControl } from '../types'

export function StepsField({ control }: Readonly<{ control: RecipeControl }>) {
  const headingId = useId()
  const { fields, append, remove } = useFieldArray({ control, name: 'steps' })

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-3'>
      <h3 id={headingId} className='text-base font-semibold'>
        Steps
      </h3>
      {fields.length === 0 && (
        <p className='text-sm text-slate-400'>No steps yet.</p>
      )}
      <div className='flex flex-col gap-3'>
        {fields.map((field, index) => (
          <Fragment key={field.id}>
            {field.section && field.section !== fields[index - 1]?.section && (
              <SectionHeading>{field.section}</SectionHeading>
            )}
            <div className='flex items-start gap-2'>
              <span
                className='mt-1.5 w-6 shrink-0 text-right text-sm font-semibold text-sky-300'
                aria-hidden
              >
                {index + 1}
              </span>
              <FormTextArea
                control={control}
                name={`steps.${index}.text`}
                label={`Step ${index + 1}`}
                hideLabel
                placeholder='What to do in this step'
                compact
                rows={2}
                className='flex-1'
              />
              <IconButton
                label={`Remove step ${index + 1}`}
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
        onClick={() => append({ text: '', section: fields.at(-1)?.section })}
      >
        Add step
      </Button>
    </section>
  )
}
