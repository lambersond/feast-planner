import { type ClipboardEvent, Fragment, type KeyboardEvent, useId } from 'react'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { flushSync } from 'react-dom'
import { useFieldArray } from 'react-hook-form'
import { DragHandle } from './drag-handle'
import { DropLine } from './drop-line'
import { isComposing } from './keys'
import { ListActions } from './list-actions'
import { RowMenu } from './row-menu'
import { SectionHeading } from './section-heading'
import { SplitStep } from './split-step'
import { useListRows } from './use-list-rows'
import { useRecipeForm } from './use-recipe-form'
import { useRowDrag } from './use-row-drag'
import {
  movedMessage,
  rowDropped,
  rowNudged,
  sectionStartedBy,
  textKept,
} from './utils'
import { IconButton } from '@/components/common/button'
import { TextArea } from '@/components/common/textarea'
import { RECIPE_LIMITS } from '@/constants'
import { isEmptyStep } from '@/schemas/recipe-schema'
import { hasSeveralLines, splitStep, stepsFromText } from '@/utils/recipe-lines'
import type { RowMove } from './types'

const STEP = { one: 'step', many: 'steps' }

export function StepsField() {
  const headingId = useId()
  const hintId = useId()
  const {
    control,
    register,
    getValues,
    setValue,
    formState: { errors },
  } = useRecipeForm()
  const { fields, append, insert, move, remove } = useFieldArray({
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

  // An empty step at `index`, in the section of the step it's added from,
  // ready to type into
  const addAt = (index: number, from: number) =>
    insert(
      index,
      { text: '', section: sectionOf(from) },
      { focusName: `steps.${index}.text` },
    )

  // Moves a step, and says where to. The sections are set first: moving the
  // step then shows them, even when it stays put and only its section changes
  const moveStep = (from: number, moved: RowMove | undefined) => {
    if (!moved) return
    for (const [index, section] of moved.sections) {
      setValue(`steps.${index}.section`, section)
    }
    move(from, moved.to)
    rows.say(movedMessage(STEP, from, moved))
  }

  // Moves a step a place, from its arrow keys or menu. Nothing scrolls the
  // list along with it, so it's then brought into view, with the button
  // focused in it.
  const nudge = (from: number, by: -1 | 1) => {
    const moved = rowNudged(getValues('steps'), from, by)
    flushSync(() => moveStep(from, moved))
    if (!moved) return
    const rows = drag.listRef.current?.querySelectorAll('[data-row]')
    rows?.[moved.to].scrollIntoView({ block: 'nearest' })
  }

  const drag = useRowDrag({
    onDrop: (from, gap) =>
      moveStep(from, rowDropped(getValues('steps'), from, gap)),
    onNudge: nudge,
  })

  // What a step's menu offers: no more steps once there are as many as can
  // be, and no moving past either end
  const menuActions = (index: number) => {
    const full = fields.length >= RECIPE_LIMITS.steps
    return {
      onAddAbove: full ? undefined : () => addAt(index, index),
      onAddBelow: full ? undefined : () => addAt(index + 1, index),
      onMoveUp: index > 0 ? () => nudge(index, -1) : undefined,
      onMoveDown: index < fields.length - 1 ? () => nudge(index, 1) : undefined,
    }
  }

  // Enter starts the next step, as a phone's return key does, since a phone
  // has no Shift+Enter. Shift+Enter still makes a new line in this one.
  const onKeyDown =
    (index: number) => (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key !== 'Enter' || event.shiftKey || isComposing(event)) return
      event.preventDefault()
      addAt(index + 1, index)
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
    <section
      ref={drag.listRef}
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
        const name = `steps.${index}.text` as const
        const section = sectionStartedBy(fields, index)
        const dropLine = drag.dropLineAt(index)
        const dragged = drag.dragging?.from === index

        return (
          <Fragment key={field.id}>
            {section && <SectionHeading>{section}</SectionHeading>}
            <div
              data-row
              className={clsx(
                'relative flex items-start gap-2',
                // Lifted above the rest as it's dragged
                dragged && 'z-10 rounded-xl bg-paper shadow-lg',
              )}
            >
              {dropLine && <DropLine at={dropLine} />}
              <div className='flex w-11 shrink-0 flex-col items-center'>
                <span
                  className='mt-3 text-sm font-bold text-primary'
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
              <div className='flex shrink-0 flex-col items-center'>
                <IconButton
                  icon={X}
                  label={`Remove step ${index + 1}`}
                  intent='normal'
                  className='mt-2'
                  onClick={() => remove(index)}
                />
                <RowMenu
                  noun={STEP}
                  label={`More for step ${index + 1}`}
                  {...menuActions(index)}
                />
              </div>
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
