import { Fragment, useId } from 'react'
import { Plus, X } from 'lucide-react'
import { useFieldArray } from 'react-hook-form'
import { SectionHeading } from './section-heading'
import { useRecipeForm } from './use-recipe-form'
import { Button, IconButton } from '@/components/common/button'
import { TextArea } from '@/components/common/textarea'

export function StepsField() {
  const headingId = useId()
  const {
    control,
    register,
    formState: { errors },
  } = useRecipeForm()
  const { fields, append, remove } = useFieldArray({ control, name: 'steps' })

  return (
    <section aria-labelledby={headingId} className='flex flex-col gap-2'>
      <h3 id={headingId} className='text-lg font-bold text-text-primary'>
        Steps
      </h3>
      {fields.length === 0 && (
        <p className='text-sm text-text-secondary italic'>No steps yet.</p>
      )}
      {fields.map((field, index) => {
        const name = `steps.${index}.text` as const

        return (
          <Fragment key={field.id}>
            {field.section && field.section !== fields[index - 1]?.section && (
              <SectionHeading>{field.section}</SectionHeading>
            )}
            <div className='flex items-start gap-2'>
              <span
                className='mt-3 w-6 shrink-0 text-right text-sm font-bold text-primary'
                aria-hidden
              >
                {index + 1}
              </span>
              <div className='min-w-0 flex-1'>
                <TextArea
                  name={name}
                  register={register}
                  aria-label={`Step ${index + 1}`}
                  placeholder='What to do in this step'
                  rows={2}
                  error={errors.steps?.[index]?.text?.message}
                  className='max-h-80 field-sizing-content'
                />
              </div>
              <IconButton
                icon={X}
                label={`Remove step ${index + 1}`}
                intent='normal'
                className='mt-2'
                onClick={() => remove(index)}
              />
            </div>
          </Fragment>
        )
      })}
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
