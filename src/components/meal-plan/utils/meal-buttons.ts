import type { RemovedFrom } from '../types'

/** Each meal's More button, which carries the meal's key. */
const MORE_BUTTONS = 'button[data-meal]'

/** The buttons in an element that match a selector, in order. */
export const buttonsIn = (element: HTMLElement | null, selector: string) => [
  ...(element?.querySelectorAll<HTMLButtonElement>(selector) ?? []),
]

/** A meal's More button in an element, by the meal's key. */
export const moreButtonOf = (element: HTMLElement | null, key: string) =>
  buttonsIn(element, MORE_BUTTONS).find(more => more.dataset.meal === key)

/** A dish's link in an element, by the dish's id, if it's there. */
export function dishLinkOf(element: HTMLElement | null, id?: number) {
  if (id === undefined) return
  const links = element?.querySelectorAll<HTMLElement>('a[data-dish]') ?? []
  return [...links].find(link => link.dataset.dish === String(id))
}

/** Where a meal's More button is among an element's, or -1. */
export const moreButtonIndex = (element: HTMLElement | null, key: string) =>
  buttonsIn(element, MORE_BUTTONS).findIndex(
    button => button.dataset.meal === key,
  )

/**
 * The More button to focus once a recipe comes off a meal: the meal's own
 * while it's still there, then the one now in its place, or the last.
 * Undefined when none are left.
 */
export function moreButtonAfterRemoval(
  element: HTMLElement | null,
  { key, index }: RemovedFrom,
) {
  const buttons = buttonsIn(element, MORE_BUTTONS)
  return (
    buttons.find(button => button.dataset.meal === key) ??
    buttons[Math.min(index, buttons.length - 1)]
  )
}
