import { useRef, useState } from 'react'
import { useAutoClear } from '../hooks/use-auto-clear'
import { useBusy } from '../hooks/use-busy'
import { useFocusAfterRender } from '../hooks/use-focus-after-render'
import {
  buttonsIn,
  moreButtonAfterRemoval,
  moreButtonIndex,
  moreButtonOf,
} from '../utils/meal-buttons'
import { mealKey } from '../utils/meals'
import {
  useMealPlanApis,
  usePlannedMealsScope,
} from '@/hooks/use-planned-meals'
import { errorMessage } from '@/utils/error-message'
import { mealName, mealWhen } from '@/utils/meal-schedule'
import type { useMealsToMark } from '../hooks/use-past-meals'
import type { CookMeal, RemovedFrom, RemoveMeal } from '../types'
import type {
  CookedFrom,
  CookFocus,
  Done,
  Marked,
  MarkFocus,
  MarkingMeals,
  MealToMark,
} from './types'

/** Each meal's Cooked and Didn’t cook buttons, which carry the meal's key. */
const MARK_BUTTONS: Record<Marked, string> = {
  cooked: 'button[data-cooked]',
  skipped: 'button[data-skipped]',
}

/**
 * What the meal plan's buttons do: take a recipe off the plan, mark a meal
 * cooked or one of the days just gone, and put a meal marked cooked back,
 * saying when any of it couldn't be done. Focus moves on as meals leave the
 * page, so `refs` go on the elements it moves between.
 */
export function useUpcomingActions(
  now: Date,
  toMark: ReturnType<typeof useMealsToMark>,
) {
  const { removeMeal, setCooked } = useMealPlanApis()
  const planShown = usePlannedMealsScope()
  const [removing, whileRemoving] = useBusy<number>()
  const [cooking, whileCooking] = useBusy<string>()
  const [marking, setMarking] = useState<MarkingMeals>(new Map())
  const [done, setDone] = useState<Done>()
  const [undoing, setUndoing] = useState(false)
  const [actionError, setActionError] = useState<string>()
  const page = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const agenda = useRef<HTMLOListElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)

  // A meal asked about's Cooked or Didn’t cook button
  const markButton = (key: string, how: Marked) =>
    buttonsIn(page.current, MARK_BUTTONS[how]).find(
      button => button.dataset[how] === key,
    )

  // The button a meal was marked cooked with, other than its More button
  const markedFrom = ({ key, from }: { key: string; from: CookedFrom }) => {
    if (from === 'card') {
      return buttonsIn(page.current, 'button[data-cook]').find(
        button => button.dataset.cook === key,
      )
    }
    if (from === 'asked') return markButton(key, 'cooked')
  }

  // After a recipe comes off the plan, focus moves to its meal's More button
  // while the meal has others, then to the next meal's, or to the page
  // heading when none are left
  const focusAfterRemoval = useFocusAfterRender<RemovedFrom>(
    from => moreButtonAfterRemoval(agenda.current, from) ?? heading.current,
  )

  // A meal marked cooked leaves the plan, so focus moves to Undo. Put back,
  // focus returns to where it was marked: the Up next card's Mark cooked
  // button, the Cooked button of the card asking about the days just gone,
  // or the meal's More button.
  const focusAfterCook = useFocusAfterRender<CookFocus>(target => {
    const button =
      target === 'undo'
        ? undoButton.current
        : (markedFrom(target) ?? moreButtonOf(agenda.current, target.key))
    return button ?? heading.current
  })

  // A meal asked about leaves the card once it's marked, so focus moves to
  // the next one's Cooked button, or the one before's, then to Undo, or to
  // the page heading once there's nothing left to ask. One that couldn't be
  // marked keeps it.
  const focusAfterMark = useFocusAfterRender<MarkFocus>(target => {
    const buttons = buttonsIn(page.current, MARK_BUTTONS.cooked)
    const next =
      'key' in target
        ? markButton(target.key, target.how)
        : (buttons[target.index] ?? buttons[target.index - 1])
    return next ?? undoButton.current ?? heading.current
  })

  const remove: RemoveMeal = meal => {
    const key = mealKey(meal)
    const index = moreButtonIndex(agenda.current, key)
    setActionError(undefined)
    void whileRemoving(meal.id, async () => {
      try {
        await removeMeal(meal.id)
        focusAfterRemoval({ key, index })
      } catch (error) {
        setActionError(
          errorMessage(error, 'That meal couldn’t be removed. Try again.'),
        )
      }
    })
  }

  // Every recipe of the meal is cooked together
  const cook: CookMeal = (group, from) => {
    const key = mealKey(group)
    const ids = group.meals.map(meal => meal.id)
    setActionError(undefined)
    void whileCooking(key, async () => {
      try {
        await setCooked(ids, true)
        setDone({
          message: `${mealWhen(group, now)} is marked cooked and off the plan.`,
          scope: planShown,
          cooked: { ids, key, from },
        })
        focusAfterCook('undo')
      } catch (error) {
        setActionError(
          errorMessage(
            error,
            'That meal couldn’t be marked cooked. Try again.',
          ),
        )
      }
    })
  }

  // A meal of the days just gone is marked cooked on the day it was planned,
  // or taken off the plan, as it wasn't
  const mark = async (group: MealToMark, how: Marked) => {
    const key = mealKey(group)
    const ids = group.meals.map(meal => meal.id)
    const name = mealName(group, now)
    const index = buttonsIn(page.current, MARK_BUTTONS.cooked).findIndex(
      button => button.dataset.cooked === key,
    )
    setActionError(undefined)
    setMarking(current => new Map(current).set(key, how))
    try {
      if (how === 'cooked') {
        await toMark.setCooked(ids, true)
        setDone({
          message: `Marked ${name} cooked.`,
          scope: toMark.scope,
          cooked: { ids, key, from: 'asked' },
        })
      } else {
        await toMark.removeMeals(ids)
        setDone({ message: `Took ${name} off the plan.`, scope: toMark.scope })
      }
      focusAfterMark({ index })
    } catch (error) {
      setActionError(
        errorMessage(
          error,
          how === 'cooked'
            ? 'That meal couldn’t be marked cooked. Try again.'
            : 'That meal couldn’t be taken off the plan. Try again.',
        ),
      )
      focusAfterMark({ key, how })
    }
    setMarking(current => {
      const rest = new Map(current)
      rest.delete(key)
      return rest
    })
  }

  // Puts a meal marked cooked back on the plan it was on
  const putBack = async (cooked: NonNullable<Done['cooked']>) => {
    setActionError(undefined)
    setUndoing(true)
    try {
      await (cooked.from === 'asked'
        ? toMark.setCooked(cooked.ids, false)
        : setCooked(cooked.ids, false))
      setDone(undefined)
      focusAfterCook({ key: cooked.key, from: cooked.from })
    } catch (error) {
      setActionError(
        errorMessage(
          error,
          'That meal couldn’t be put back on the plan. Try again.',
        ),
      )
    }
    setUndoing(false)
  }

  // A meal marked cooked's message clears on its own, unless something's
  // been done since. Focus on its Undo moves to the page heading first,
  // without scrolling, so it isn't lost with it.
  const clearDone = (cleared: Done) => {
    if (cleared !== done) return
    if (document.activeElement === undoButton.current) {
      heading.current?.focus({ preventScroll: true })
    }
    setDone(current => (current === cleared ? undefined : current))
  }

  // Only while its plan shows, as that's the plan it goes back on
  const shown = done?.scope === planShown ? done : undefined
  // Only a meal marked cooked clears on its own; other messages stay
  const autoClear = useAutoClear(
    done?.cooked ? done : undefined,
    shown !== undefined,
    clearDone,
  )

  // Once Undo's pressed, the message stays, even when it fails, so it can
  // be tried again
  const undoCook = () => {
    if (!done?.cooked) return
    autoClear.hold()
    void putBack(done.cooked)
  }

  const markCooked = (group: MealToMark) => {
    void mark(group, 'cooked')
  }

  const markSkipped = (group: MealToMark) => {
    void mark(group, 'skipped')
  }

  return {
    refs: { page, heading, agenda, undoButton },
    removing,
    cooking,
    marking,
    done: shown,
    undoing,
    actionError,
    remove,
    cook,
    markCooked,
    markSkipped,
    undoCook,
    /** Goes on the message, so its time waits while a pointer's on it. */
    pauseOnPointer: autoClear.pauseOnPointer,
  }
}
