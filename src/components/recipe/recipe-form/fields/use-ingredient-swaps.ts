import { flushSync } from 'react-dom'
import { useWatch } from 'react-hook-form'
import { useRecipeForm } from './use-recipe-form'
import { focusField, removedMessage } from './utils'
import { RECIPE_LIMITS } from '@/constants'
import type { RecipeFormInput } from '@/schemas/recipe-schema'
import type { RefObject } from 'react'

// What re-renders the list: how many swaps each row has, not what's typed
const swapCounts = (rows: RecipeFormInput['ingredients']) =>
  rows.map(({ swaps }) => swaps?.length ?? 0)

// The row's swaps, a box for each
const swapsField = (index: number) => `ingredients.${index}.swaps` as const

const SWAP = { one: 'swap', many: 'swaps' }

/**
 * The swaps under the ingredient rows, other ingredients that will do
 * instead: adds an empty box under a row, focused, up to as many as a line
 * can offer, or one holding a swap, as from swap ideas, leaving focus where
 * it is, and removes one, saying so with `say`, focus going on to the row's
 * next box, else the one before, else its ingredient.
 */
export function useIngredientSwaps(
  listRef: RefObject<HTMLElement | null>,
  say: (message: string) => void,
) {
  const { control, getValues, setValue, getFieldState, trigger } =
    useRecipeForm()
  // Shown again as swaps are added or removed. What's watched only catches
  // up with the field array's own changes after they're shown, so each
  // row's swaps are read as they are now.
  useWatch({ control, name: 'ingredients', compute: swapCounts })

  const swapsOf = (index: number) => getValues(swapsField(index)) ?? []
  // Shown at once, so focus can go straight into them
  const setSwaps = (index: number, swaps: string[]) =>
    flushSync(() => setValue(swapsField(index), swaps))

  const add = (index: number) => {
    const swaps = swapsOf(index)
    setSwaps(index, [...swaps, ''])
    focusField(listRef.current, `${swapsField(index)}.${swaps.length}`)
  }

  const remove = (index: number, swap: number) => {
    const name = `ingredients.${index}.name` as const
    const swaps = swapsOf(index)
    const left = swaps.filter((_, at) => at !== swap)
    setSwaps(index, left)
    // The boxes after it take its number, so it's said by what it said
    say(removedMessage(SWAP, swap, swaps[swap]))
    focusField(
      listRef.current,
      left.length > 0
        ? `${swapsField(index)}.${Math.min(swap, left.length - 1)}`
        : name,
    )
    // A row asked for an ingredient only for its swap is asked no longer
    if (getFieldState(name).error) void trigger(name)
  }

  return {
    /** How many swaps the row at `index` has. */
    countOf: (index: number) => swapsOf(index).length,
    /** Adds a swap to the row at `index`; none once it has all it can. */
    adder: (index: number) =>
      swapsOf(index).length < RECIPE_LIMITS.swaps
        ? () => add(index)
        : undefined,
    /**
     * Adds a box holding `swap` to the row at `index`, leaving focus where
     * it is; none once it has all it can.
     */
    addSwap: (index: number, swap: string) => {
      const swaps = swapsOf(index)
      if (swaps.length < RECIPE_LIMITS.swaps) setSwaps(index, [...swaps, swap])
    },
    remove,
  }
}
