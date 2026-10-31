import { type ClipboardEvent, Fragment, type KeyboardEvent, useId } from 'react'
import { Scissors, X } from 'lucide-react'
import { useFieldArray, useWatch } from 'react-hook-form'
import { isComposing } from './keys'
import { ListActions } from './list-actions'
import { SectionHeading } from './section-heading'
import { textKept, useListRows } from './use-list-rows'
import { useRecipeForm } from './use-recipe-form'
import { Button, IconButton } from '@/components/common/button'
import { TextArea } from '@/components/common/textarea'
import { RECIPE_LIMITS } from '@/constants'
import { isEmptyStep } from '@/schemas/recipe-schema'
import { hasSeveralLines, splitStep, stepsFromText } from '@/utils/recipe-lines'

const STEP = { one: 'step', many: 'steps' }

type SplitStepProps = {
  index: number
  onSplit: VoidFunction
}

// Offers to split a step that reads as several, as a method imported or
// saved as one paragraph does, into those steps
function SplitStep({ index, onSplit }: Readonly<SplitStepProps>) {
  const { control } = useRecipeForm()
  const text = useWatch({ control, name: `steps.${index}.text` })
  if (splitStep(text ?? '').parts.length < 2) return

  return (
    <Button
      variant='ghost'
      size='sm'
      icon={Scissors}
      aria-label={`Split step ${index + 1} into steps`}
      className='-ml-3 min-h-11'
      onClick={onSplit}
    >
      Split into steps
    </Button>
  )
}

export function StepsField() {
  const headingId = useId()
  const {
    control,
    register,
    getValues,
    formState: { errors },
  } = useRecipeForm()
  const { fields, append, insert, remove } = useFieldArray({
    control,
    name: 'steps',
  })
  const rows = useListRows({
    rows: () => getValues('steps'),
    remove,
    insert,
    isEmpty: isEmptyStep,
    limit: RECIPE_LIMITS.steps,
    firstField: index => `steps.${index}.text`,
    noun: STEP,
  })

  const sectionOf = (index: number) => getValues(`steps.${index}.section`)

  // Enter starts the next step, as a phone's return key does, since a phone
  // has no Shift+Enter. Shift+Enter still makes a new line in this one.
  const onKeyDown =
    (index: number) => (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key !== 'Enter' || event.shiftKey || isComposing(event)) return
      event.preventDefault()
      insert(
        index + 1,
        { text: '', section: sectionOf(index) },
        { focusName: `steps.${index + 1}.text` },
      )
    }

  // A list pasted into a step fills it if it's empty, and adds the rest after
  // it. A step with something else in it keeps it, and the list goes after.
  const onPaste =
    (index: number) => (event: ClipboardEvent<HTMLTextAreaElement>) => {
      const text = event.clipboardData.getData('text')
      if (!hasSeveralLines(text)) return
      event.preventDefault()
      const leftEmpty = !textKept(event.currentTarget).trim()
      rows.addFrom(index, stepsFromText(text, sectionOf(index)), leftEmpty)
    }

  // The steps a step reads as go in its place, in its section
  const split = (index: number) => {
    const { parts } = splitStep(getValues(`steps.${index}.text`))
    const section = sectionOf(index)
    rows.replace(
      index,
      parts.map(text => ({ text, section })),
      {
        done: `Split into ${parts.length} steps.`,
        kept: `Step ${index + 1} wasn't split`,
      },
    )
  }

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
                  onKeyDown={onKeyDown(index)}
                  onPaste={onPaste(index)}
                />
                <SplitStep index={index} onSplit={() => split(index)} />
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
      <ListActions
        noun={STEP}
        addLabel='Add step'
        onAdd={() => append({ text: '', section: fields.at(-1)?.section })}
        severalLabel='One step per line'
        severalPlaceholder={'Heat the oven to 200°C.\nMix the flour and salt.'}
        onAddSeveral={text =>
          rows.addAtEnd(stepsFromText(text, rows.endSection()))
        }
        status={rows.status}
      />
    </section>
  )
}
