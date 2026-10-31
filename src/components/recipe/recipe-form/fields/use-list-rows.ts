import { useState } from 'react'
import type { RecipeInput } from '@/schemas/recipe-schema'
import type { FieldArrayMethodProps, FieldPath } from 'react-hook-form'

/** What a list holds, like "ingredient" and "ingredients". */
export type ListNoun = { one: string; many: string }

/**
 * What the last rows added were, or why some weren't. `key` changes with
 * each add, so saying the same again is still announced.
 */
export type ListStatus = { message: string; key: number }

type Row = { section?: string | null }

type ListRowsOptions<R extends Row> = {
  /** The list's rows as they are now. */
  rows: () => R[]
  /**
   * The list's own field array methods, which move each row's error with
   * it, and leave the other rows' inputs as they are.
   */
  remove: (index: number[]) => void
  insert: (index: number, rows: R[], options: FieldArrayMethodProps) => void
  isEmpty: (row: R) => boolean
  /** The most rows the list can have. */
  limit: number
  /** The field to focus in a row, like its amount. */
  firstField: (index: number) => FieldPath<RecipeInput>
  noun: ListNoun
}

const countOf = (count: number, { one, many }: ListNoun) =>
  `${count} ${count === 1 ? one : many}`

const limitOf = (limit: number, noun: ListNoun) =>
  `a recipe can have up to ${limit} ${noun.many}`

/** What adding rows did, for the list's status. */
function addedMessage(
  added: number,
  leftOut: number,
  noun: ListNoun,
  limit: number,
) {
  if (added === 0 && leftOut === 0) return `No ${noun.many} to add.`
  const limited = limitOf(limit, noun)
  if (added === 0) return `No ${noun.many} were added, as ${limited}.`
  const message = `Added ${countOf(added, noun)}.`
  if (leftOut === 0) return message
  return `${message} ${leftOut} ${leftOut === 1 ? 'was' : 'were'} left out, as ${limited}.`
}

// Where the list's empty rows at the end start
function startOfEmptyEnd<R>(rows: R[], isEmpty: (row: R) => boolean) {
  let start = rows.length
  while (start > 0 && isEmpty(rows[start - 1])) start -= 1
  return start
}

const range = (start: number, count: number) =>
  Array.from({ length: count }, (_, i) => start + i)

/**
 * Adds several rows to an ingredient or step list at once, as many as fit,
 * or puts them in place of one, moving focus to the first one added and
 * saying what was added.
 */
export function useListRows<R extends Row>({
  rows,
  remove,
  insert,
  isEmpty,
  limit,
  firstField,
  noun,
}: ListRowsOptions<R>) {
  const [status, setStatus] = useState<ListStatus>({ message: '', key: 0 })
  const say = (message: string) =>
    setStatus(({ key }) => ({ message, key: key + 1 }))
  // How many rows fit in place of `replacing` rows
  const roomFor = (replacing: number) =>
    Math.max(limit - (rows().length - replacing), 0)

  // Puts the rows in place of `replacing` rows from `start`. Returns how
  // many were added.
  const place = (items: R[], start: number, replacing: number) => {
    const added = items.slice(0, roomFor(replacing))
    say(addedMessage(added.length, items.length - added.length, noun, limit))
    if (added.length === 0) return 0

    if (replacing > 0) remove(range(start, replacing))
    insert(start, added, { focusName: firstField(start) })
    return added.length
  }

  return {
    status,
    /** The section rows added at the end go in: the last filled row's. */
    endSection: () => {
      const current = rows()
      return current[startOfEmptyEnd(current, isEmpty) - 1]?.section
    },
    /** Adds rows after the last filled one, in place of empty rows after it. */
    addAtEnd: (items: R[]) => {
      const current = rows()
      const start = startOfEmptyEnd(current, isEmpty)
      return place(items, start, current.length - start)
    },
    /**
     * Adds rows pasted into a row: the first in place of that row when
     * the paste leaves nothing else in it, or else all after it, so what's
     * in it is kept.
     */
    addFrom: (index: number, items: R[], rowLeftEmpty: boolean) =>
      rowLeftEmpty ? place(items, index, 1) : place(items, index + 1, 0),
    /**
     * Puts rows in place of the one at `index`, as when a step is split
     * into steps, only if they all fit, so none of what it said is lost.
     * Says `done` once they're in, or else `kept` and why.
     */
    replace: (
      index: number,
      items: R[],
      { done, kept }: { done: string; kept: string },
    ) => {
      if (items.length > roomFor(1)) {
        say(`${kept}, as ${limitOf(limit, noun)}.`)
        return false
      }
      say(done)
      remove([index])
      insert(index, items, { focusName: firstField(index) })
      return true
    },
  }
}

/**
 * What a field keeps of its text when something's pasted into it, without
 * what's selected, which the paste replaces.
 */
export function textKept({
  value,
  selectionStart,
  selectionEnd,
}: HTMLInputElement | HTMLTextAreaElement) {
  const end = value.length
  return (
    value.slice(0, selectionStart ?? end) + value.slice(selectionEnd ?? end)
  )
}
