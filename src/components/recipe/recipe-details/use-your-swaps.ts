import { type SubmitEvent, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { flushSync } from 'react-dom'
import { pantrySentence, swapsIntro, swapsToSave, valuesOf } from './utils'
import { useOffline } from '@/hooks/use-connectivity'
import { useRecipes, useRecipesStatus } from '@/hooks/use-recipes'
import { saveSwaps } from '@/utils/pantry-api'
import type { BoxProblem, SwapValues, YourSwapsProps } from './types'

/**
 * The Your swaps panel: whether it's open to change the swaps, what's typed
 * in each box, by its need's match, and saving them all at once. Opening
 * fills each box with what's kept and puts focus in the first, or on Save
 * when the recipe needs nothing now; Cancel gives focus back to the button
 * that opened it. Once they're kept, it closes, the page reloads its server
 * data, and focus goes to its heading. What's wrong with one box shows
 * under it, with focus on it; anything else shows as an alert, with focus
 * on Save. A button that can't take focus, as offline, leaves it on the
 * heading. Whether the pantry counts the swaps is said once the library has
 * loaded: only for a recipe in it.
 */
export function useYourSwaps({
  recipeId,
  view,
}: Readonly<Pick<YourSwapsProps, 'recipeId' | 'view'>>) {
  const router = useRouter()
  const offline = useOffline()
  const recipes = useRecipes()
  const loaded = useRecipesStatus() === 'ready'
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<SwapValues>({})
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<BoxProblem>()
  const [error, setError] = useState<string>()
  const heading = useRef<HTMLHeadingElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const saver = useRef<HTMLButtonElement>(null)
  const boxes = useRef(new Map<string, HTMLInputElement>())

  // The library is what's counted against the pantry, as Add to plan
  // checks it
  const inLibrary = recipes.some(own => own.id === recipeId)

  const boxRef = (match: string) => (box: HTMLInputElement | null) => {
    if (box) boxes.current.set(match, box)
    else boxes.current.delete(match)
  }

  // Focus goes to a button, or to the heading when the button can't take
  // it, as when it's disabled offline
  const focusOn = (button: HTMLButtonElement | null) =>
    (button && !button.disabled ? button : heading.current)?.focus()

  const start = () => {
    flushSync(() => {
      setValues(valuesOf(view.needs))
      setProblem(undefined)
      setError(undefined)
      setOpen(true)
    })
    const [first] = view.needs
    if (first) boxes.current.get(first.match)?.focus()
    else focusOn(saver.current)
  }

  const cancel = () => {
    flushSync(() => setOpen(false))
    focusOn(opener.current)
  }

  // What was said is wrong with a need's box, if anything
  const problemOf = (match: string) =>
    problem?.match === match ? problem.message : undefined

  // A change takes away what was said was wrong with that box
  const change = (match: string, value: string) => {
    setValues(current => ({ ...current, [match]: value }))
    if (problem?.match === match) setProblem(undefined)
  }

  const save = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    setProblem(undefined)
    setError(undefined)
    setSaving(true)
    const failed = await saveSwaps(recipeId, swapsToSave(view.needs, values))
    setSaving(false)
    if (!failed) {
      flushSync(() => setOpen(false))
      heading.current?.focus()
      router.refresh()
      return
    }
    const { insteadOf, message } = failed
    const box =
      insteadOf === undefined ? undefined : boxes.current.get(insteadOf)
    if (insteadOf === undefined || !box) {
      // Shown, with Save ready again, before focus goes back to it
      flushSync(() => setError(message))
      focusOn(saver.current)
      return
    }
    // Shown before focus moves, so a screen reader reads it with the box
    flushSync(() => setProblem({ match: insteadOf, message }))
    box.focus()
  }

  return {
    open,
    values,
    saving,
    problemOf,
    error,
    offline,
    ...swapsIntro(view),
    pantry: pantrySentence(loaded, inLibrary),
    refs: { heading, opener, saver, box: boxRef },
    start,
    cancel,
    change,
    save,
  }
}
