import { useEffect, useRef, useState } from 'react'
import { CHECKBOXES, FAILED } from './constants'
import { forgetOfferedBut, markOffered, useOffered } from './put-away-offered'
import { toPutAway } from './utils'
import { PANTRY_LIMITS } from '@/constants'
import { errorMessage } from '@/utils/error-message'
import { addToPantry } from '@/utils/pantry-api'
import { addedMessage } from '@/utils/pantry-messages'
import type { PutAwayItem, PutAwayOptions, PutAwayState } from './types'

// With no keys left out, everything ticked
const NO_KEYS = new Set<string>()

// Adds the names seen `today`, in turns, as the pantry takes only so many
// at once and a big shop can tick more, each turn once the one before is
// saved. Adding what's there already only marks it seen, so trying again
// after a turn fails adds the rest. Gives what was added and what was
// there already.
async function addInTurns(names: string[], today: string) {
  const added: string[] = []
  const already: string[] = []
  for (let at = 0; at < names.length; at += PANTRY_LIMITS.perAdd) {
    const turn = names.slice(at, at + PANTRY_LIMITS.perAdd)
    const answer = await addToPantry(turn, today)
    added.push(...answer.added)
    already.push(...answer.already)
  }
  return { added, already }
}

/**
 * Put in pantry, after a shop. Its card offers it once something's ticked
 * on the lists that the pantry doesn't have, when the pantry has something
 * in it, and it wasn't offered in this browser already. The panel lists
 * everything ticked that the pantry doesn't have, unticked, to tick what
 * to keep, and adds that, seen today. Not now and adding both mark what
 * was offered, so the card goes until something else is ticked. What an
 * add did is said where the card was, and the lists and the pantry load
 * again once it settles. Focus goes where the card was once it goes, or
 * after Not now to the list just above it.
 */
export function usePutAway({
  parts,
  pantry,
  settled,
  today,
  catchUp,
  page,
  doneToggle,
}: PutAwayOptions): PutAwayState {
  const offered = useOffered()
  const [open, setOpen] = useState(false)
  // What the panel lists, as it was when it opened
  const [shown, setShown] = useState<PutAwayItem[]>([])
  const [ticked, setTicked] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  const [said, setSaid] = useState<string>()
  const saidRef = useRef<HTMLParagraphElement>(null)
  // What focus goes to once the card's gone, if it went with it
  const focusNext = useRef<() => HTMLElement | null | undefined>(undefined)

  const pantryKeys = new Set(pantry?.items.map(item => item.key))
  // What the panel lists, and of that what wasn't offered yet, which the
  // card's for
  const toPut = toPutAway(parts, pantryKeys)
  const offering =
    (pantry?.items.length ?? 0) > 0 &&
    toPutAway(parts, pantryKeys, offered).length > 0
  const allTicked = shown.length > 0 && ticked.length === shown.length

  // What was offered is forgotten once it isn't ticked, so it's offered
  // again when it's ticked on another list, as next week's; but not while a
  // list that would show couldn't be loaded, as what's ticked on it isn't
  // known. It's written only when something's forgotten.
  useEffect(() => {
    if (!settled) return
    forgetOfferedBut(toPutAway(parts, NO_KEYS).map(item => item.key))
  })

  // The button that had focus goes with the card, so focus goes on, unless
  // it was moved elsewhere meanwhile, as while an add was saved
  useEffect(() => {
    const next = focusNext.current
    if (!next) return
    focusNext.current = undefined
    if (document.activeElement === document.body) next()?.focus()
  })

  const openPanel = () => {
    setShown(toPut)
    setTicked([])
    setError(undefined)
    setSaid(undefined)
    setOpen(true)
  }

  // Focus goes to the list just above where the card was: what's checked
  // off, when it's tucked away under it, or the last row
  const notNow = () => {
    markOffered(toPut.map(item => item.key))
    setSaid(undefined)
    focusNext.current = () =>
      doneToggle.current ??
      [...(page.current?.querySelectorAll<HTMLElement>(CHECKBOXES) ?? [])].at(
        -1,
      )
  }

  const toggle = (key: string) => {
    setTicked(keys =>
      keys.includes(key) ? keys.filter(other => other !== key) : [...keys, key],
    )
  }

  const tickAll = () => {
    setTicked(allTicked ? [] : shown.map(item => item.key))
  }

  // Adds what's ticked, by the lists' names, and once it's added, says so
  // where the card was, with focus there
  const add = async () => {
    const names = shown
      .filter(item => ticked.includes(item.key))
      .map(item => item.name)
    setSaving(true)
    setError(undefined)
    try {
      const { added, already } = await addInTurns(names, today)
      markOffered(shown.map(item => item.key))
      setOpen(false)
      setSaid(addedMessage(added, already))
      focusNext.current = () => saidRef.current
      catchUp()
    } catch (error_) {
      setError(errorMessage(error_, FAILED.pantryChange))
    }
    setSaving(false)
  }

  return {
    offering,
    open,
    rows: shown.map(({ key, name }) => ({ id: key, label: name })),
    ticked,
    allTicked,
    saving,
    error,
    said,
    saidRef,
    openPanel,
    notNow,
    toggle,
    tickAll,
    add,
    close: () => setOpen(false),
  }
}
