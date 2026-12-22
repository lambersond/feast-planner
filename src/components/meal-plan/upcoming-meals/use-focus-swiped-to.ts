import { useEffect, useRef } from 'react'

// A card's title, a link, which takes focus once the card's swiped to
const TITLE = 'h3 a'

/**
 * Keeps focus on the cards a finger swipes between. The card swiped from
 * goes as a swipe lands, so focus in it would drop to the page; instead, the
 * title of the card swiped to takes it once that's rendered, without
 * scrolling. `ref` goes on what holds the cards, and `landing` runs as a
 * swipe lands, before the card swiped to is shown.
 */
export function useFocusSwipedTo() {
  const ref = useRef<HTMLDivElement>(null)
  // Whether focus was in the card swiped from as the swipe landed
  const refocus = useRef(false)

  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    // Still in a card, as when the meal swiped to had gone and the card
    // swiped from stayed
    const cards = ref.current
    if (!cards || cards.contains(document.activeElement)) return
    cards.querySelector<HTMLElement>(TITLE)?.focus({ preventScroll: true })
  })

  return {
    ref,
    landing: () => {
      refocus.current = ref.current?.contains(document.activeElement) ?? false
    },
  }
}
