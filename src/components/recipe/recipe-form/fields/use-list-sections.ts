import { flushSync } from 'react-dom'
import { useWatch } from 'react-hook-form'
import { useRecipeForm } from './use-recipe-form'
import {
  headingRemoved,
  headingRemovedMessage,
  keyedLines,
  movedMessage,
  rowNudged,
  sectionAdded,
  sectionKeysOf,
  sectionName,
  sectionRenamed,
  sectionsMoved,
  sectionStarted,
  sectionStartedBy,
  sectionsTidied,
} from './utils'
import type {
  ListSectionsOptions,
  RowMenuActions,
  RowMove,
  RowSection,
  SectionChanges,
  SectionedRow,
  SectionFieldProps,
} from './types'

// What re-renders the list: the sections its rows are in, not what's typed
const sectionsOnly = (rows: readonly RowSection[]) =>
  rows.map(({ section, sectionKey }) => ({ section, sectionKey }))

/**
 * The sections of an ingredient or step list: rows added in the section of
 * the row they're added from, moved past headings, and sections started,
 * added, named and removed, with focus and what's said following along.
 * Rows are told apart by section by their keys, so a heading stays put while
 * its name's typed or emptied.
 */
export function useListSections({
  name,
  noun,
  limit,
  listRef,
  addRow,
  move,
  firstField,
  say,
}: ListSectionsOptions) {
  const {
    control,
    getValues,
    setValue,
    clearErrors,
    formState: { errors },
  } = useRecipeForm()
  // Shown again as rows change sections, which the field array doesn't
  // follow. What's watched only catches up with the field array's own
  // changes after they're shown, so the rows are read as they are now.
  useWatch({ control, name, compute: sectionsOnly })
  const rowsNow = (): RowSection[] => getValues(name)
  const rows = rowsNow()
  const keys = sectionKeysOf(rows)
  const full = rows.length >= limit

  // A row in another section has no heading left without a name, so no
  // error from that, which a heading put over it later would show
  const apply = (changes: SectionChanges) => {
    for (const [index, { section, sectionKey }] of changes) {
      setValue(`${name}.${index}.section`, section)
      setValue(`${name}.${index}.sectionKey`, sectionKey)
      clearErrors(`${name}.${index}.section`)
    }
  }

  const sectionOf = (index: number): RowSection => {
    const { section, sectionKey } = rowsNow()[index] ?? {}
    return { section, sectionKey }
  }

  // An empty row at `index`, in the section of the row at `from`, ready to
  // type into
  const addAt = (index: number, from: number) =>
    addRow(index, sectionOf(from), { focusName: firstField(index) })

  // Moves a row, and says where to. The sections are set first: moving the
  // row then shows them, even when it stays put and only its section changes
  const moveRow = (from: number, moved: RowMove | undefined) => {
    if (!moved) return
    const before = rowsNow()
    apply(sectionsMoved(before, moved))
    move(from, moved.to)
    say(
      movedMessage(noun, from, {
        ...moved,
        was: sectionName(before, moved.was),
        section: sectionName(before, moved.section),
      }),
    )
  }

  // Moves a row a place, from its arrow keys or menu. Nothing scrolls the
  // list along with it, so it's then brought into view, with the button
  // focused in it.
  const nudge = (from: number, by: -1 | 1) => {
    const moved = rowNudged(sectionKeysOf(rowsNow()), from, by)
    flushSync(() => moveRow(from, moved))
    if (!moved) return
    const shown = listRef.current?.querySelectorAll('[data-row]')
    shown?.[moved.to].scrollIntoView({ block: 'nearest' })
  }

  const headingField = (index: number) => `${name}.${index}.section` as const

  // Straight to the field, as the form's setFocus waits a moment, so a menu
  // closing in the meantime would take focus back to its button first
  const focus = (field: string) => {
    const fields = listRef.current?.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement
    >('input, textarea')
    for (const element of fields ?? []) {
      if (element.name === field) element.focus()
    }
  }

  // A heading over the row, its section's name to type in straight away
  const startSectionAt = (index: number) => {
    flushSync(() => apply(sectionStarted(rowsNow(), index)))
    focus(headingField(index))
    say('Section added.')
  }

  // Its rows join the section above, and focus goes to the first of them
  const removeHeading = (index: number) => {
    const before = rowsNow()
    flushSync(() => apply(headingRemoved(before, index)))
    focus(firstField(index))
    say(
      headingRemovedMessage(
        noun,
        sectionName(before, before[index - 1]?.sectionKey),
      ),
    )
  }

  const addSection = () => {
    const index = rowsNow().length
    addRow(index, sectionAdded(rowsNow()), { focusName: headingField(index) })
    say('Section added.')
  }

  return {
    /** The section of the row at `index`, for rows added from it. */
    sectionOf,
    addAt,
    moveRow,
    nudge,
    /** The rows' section keys, which the move rules go by. */
    keys,
    /** What the More menu of the row at `index` offers. */
    menu: (index: number): RowMenuActions => ({
      onAddAbove: full ? undefined : () => addAt(index, index),
      onAddBelow: full ? undefined : () => addAt(index + 1, index),
      onMoveUp: index > 0 ? () => nudge(index, -1) : undefined,
      onMoveDown: index < rows.length - 1 ? () => nudge(index, 1) : undefined,
      onStartSection: sectionStartedBy(keys, index)
        ? undefined
        : () => startSectionAt(index),
    }),
    /** Adds a heading at the end, with an empty row; none once it's full. */
    addSection: full ? undefined : addSection,
    /** The heading over the row at `index`, where a section starts. */
    heading: (index: number): SectionFieldProps | undefined => {
      if (!sectionStartedBy(keys, index)) return
      // Where it is, as two headings can have one name
      const before = `before ${noun.one} ${index + 1}`
      const named = [rows[index].section?.trim(), before].filter(Boolean)
      return {
        name: headingField(index),
        label: `Name of the section ${before}`,
        removeLabel: `Remove the heading ${named.join(' ')}`,
        error: errors[name]?.[index]?.section?.message,
        onRename: section => apply(sectionRenamed(rowsNow(), index, section)),
        onNext: () => focus(firstField(index)),
        onRemove: () => removeHeading(index),
      }
    },
    /**
     * Rows read from text, to add from the row at `from`, each in the
     * section the text puts it in.
     */
    keyed: <R extends SectionedRow>(lines: R[], from: number) =>
      keyedLines(lines, sectionOf(from), rowsNow()),
    /** Puts sections right once rows from text are added among others. */
    tidy: () => apply(sectionsTidied(rowsNow())),
  }
}
