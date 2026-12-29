import { useState } from 'react'
import {
  addedMessage,
  limitOf,
  range,
  removedMessage,
  startOfEmptyEnd,
} from './utils'
import { useRowFocus } from '@/hooks/use-row-focus'
import type { ListRowsOptions, ListStatus } from './types'

/**
 * Adds several rows to an ingredient or step list at once, as many as fit,
 * or puts them in place of one, moving focus to the first one added and
 * saying what was added. Removes a row, saying so, with focus going on to
 * the row then in its place. Other changes to the list are said with `say`.
 */
export function useListRows<R>({
  rows,
  remove,
  insert,
  isEmpty,
  limit,
  firstField,
  noun,
  listRef,
}: ListRowsOptions<R>) {
  const [status, setStatus] = useState<ListStatus>({ message: '', key: 0 })
  const say = (message: string) =>
    setStatus(({ key }) => ({ message, key: key + 1 }))
  // Once a row's removed, focus goes to the More button of the row then in
  // its place, or the last row's after the last, or to adding once none are
  // left. It moves once the row's gone, and the button its menu gives focus
  // back to has gone with it, so that can't take focus back.
  const focusAt = useRowFocus(listRef, '[data-row-menu]', () =>
    listRef.current?.querySelector<HTMLElement>('[data-list-add]'),
  )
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
    /** Says what changed in the list, as its status. */
    say,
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
    /**
     * Removes the row at `index`, saying so by its `name`, if it has one,
     * or else by where it was.
     */
    removeAt: (index: number, name?: string) => {
      say(removedMessage(noun, index, name))
      focusAt.current = index
      remove([index])
    },
  }
}
