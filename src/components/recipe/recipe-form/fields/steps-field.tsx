import {
  type ClipboardEvent,
  Fragment,
  type KeyboardEvent,
  useId,
  useRef,
} from 'react'
import clsx from 'clsx'
import { useFieldArray } from 'react-hook-form'
import { DragHandle } from './drag-handle'
import { DropLine } from './drop-line'
import { isComposing } from './keys'
import { ListActions } from './list-actions'
import { RemoveButton } from './remove-button'
import { RowMenu } from './row-menu'
import { SectionField } from './section-field'
import { SplitStep } from './split-step'
import { useListRows } from './use-list-rows'
import { useListSections } from './use-list-sections'
import { useRecipeForm } from './use-recipe-form'
import { useRowDrag } from './use-row-drag'
import { rowDropped, textKept } from './utils'
import { TextArea } from '@/components/common/textarea'
import { RECIPE_LIMITS } from '@/constants'
import { isEmptyStep } from '@/schemas/recipe-schema'
import { hasSeveralLines, splitStep, stepsFromText } from '@/utils/recipe-lines'

const STEP = { one: 'step', many: 'steps' }

// Where a step's typed into, as when it's added
const firstField = (index: number) => `steps.${index}.text` as const

export function StepsField() {
  const headingId = useId()
  const hintId = useId()
  const listRef = useRef<HTMLElement>(null)
  const {
    control,
    register,
    getValues,
    formState: { errors },
  } = useRecipeForm()
  const { fields, insert, move, remove } = useFieldArray({
    control,
    name: 'steps',
  })
  const rows = useListRows({
    rows: () => getValues('steps'),
    remove,
    insert,
    isEmpty: isEmptyStep,
    limit: RECIPE_LIMITS.steps,
    firstField,
    noun: STEP,
  })
  const sections = useListSections({
    name: 'steps',
    noun: STEP,
    limit: RECIPE_LIMITS.steps,
    listRef,
    addRow: (index, section, options) =>
      insert(index, { text: '', ...section }, options),
    move,
    firstField,
    say: rows.say,
  })

  const drag = useRowDrag({
    listRef,
    onDrop: (from, gap) =>
      sections.moveRow(from, rowDropped(sections.keys, from, gap)),
    onNudge: sections.nudge,
  })

  // Enter starts the next step, as a phone's return key does, since a phone
  // has no Shift+Enter. Shift+Enter still makes a new line in this one.
  const onKeyDown =
    (index: number) => (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key !== 'Enter' || event.shiftKey || isComposing(event)) return
      event.preventDefault()
      sections.addAt(index + 1, index)
    }

  // A list pasted into a step fills it if it's empty, and adds the rest after
  // it. A step with something else in it keeps it, and the list goes after.
  const onPaste =
    (index: number) => (event: ClipboardEvent<HTMLTextAreaElement>) => {
      const text = event.clipboardData.getData('text')
      if (!hasSeveralLines(text)) return
      event.preventDefault()
      const leftEmpty = !textKept(event.currentTarget).trim()
      const { section } = sections.sectionOf(index)
      rows.addFrom(
        index,
        sections.keyed(stepsFromText(text, section), index),
        leftEmpty,
      )
      sections.tidy()
    }

  // The steps a step reads as go in its place, in its section
  const split = (index: number) => {
    const { parts } = splitStep(getValues(`steps.${index}.text`))
    const section = sections.sectionOf(index)
    rows.replace(
      index,
      parts.map(text => ({ text, ...section })),
      {
        done: `Split into ${parts.length} steps.`,
        kept: `Step ${index + 1} wasn't split`,
      },
    )
  }

  // Lines typed or pasted in Add several go after the last step, in its
  // section
  const addSeveral = (text: string) => {
    const last = fields.length - 1
    const { section } = sections.sectionOf(last)
    return rows.addAtEnd(sections.keyed(stepsFromText(text, section), last))
  }

  return (
    <section
      ref={listRef}
      aria-labelledby={headingId}
      className='flex flex-col gap-2'
    >
      <h3 id={headingId} className='text-lg font-bold text-text-primary'>
        Steps
      </h3>
      <p id={hintId} hidden>
        Drag it, or use the up and down arrow keys, to move the step.
      </p>
      {fields.length === 0 && (
        <p className='text-sm text-text-secondary italic'>No steps yet.</p>
      )}
      {fields.map((field, index) => {
        const name = firstField(index)
        const heading = sections.heading(index)
        const dropLine = drag.dropLineAt(index)
        const dragged = drag.dragging?.from === index

        return (
          <Fragment key={field.id}>
            {heading && <SectionField {...heading} />}
            <div
              data-row
              className={clsx(
                'relative flex items-start gap-1',
                // Lifted above the rest as it's dragged
                dragged && 'z-10 rounded-xl bg-paper shadow-lg',
              )}
            >
              {dropLine && <DropLine at={dropLine} />}
              {/* Level with the text box, beside its first line */}
              <div className='mt-1 flex shrink-0 items-center'>
                <span
                  className='w-5 text-right text-sm font-bold text-primary tabular-nums'
                  aria-hidden
                >
                  {index + 1}
                </span>
                <DragHandle
                  label={`Move step ${index + 1}`}
                  hintId={hintId}
                  {...drag.handle(index)}
                />
              </div>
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
              <div className='mt-1 flex shrink-0 items-center'>
                <RowMenu
                  noun={STEP}
                  label={`More for step ${index + 1}`}
                  {...sections.menu(index)}
                />
                <RemoveButton
                  label={`Remove step ${index + 1}`}
                  onClick={() => remove(index)}
                />
              </div>
            </div>
          </Fragment>
        )
      })}
      <ListActions
        noun={STEP}
        addLabel='Add step'
        onAdd={() => sections.addAt(fields.length, fields.length - 1)}
        severalLabel='One step per line'
        severalPlaceholder={
          'Heat the oven to 200°C.\nFor the sauce:\nMelt the butter.'
        }
        onAddSeveral={addSeveral}
        onAddSection={sections.addSection}
        status={rows.status}
      />
    </section>
  )
}
