import { useState } from 'react'

/**
 * Which of the rows `ids` are ticked, none to start, with ticking or
 * unticking one, ticking all, or none once all are, and unticking all.
 */
export function useTicks(ids: string[]) {
  const [ticked, setTicked] = useState<string[]>([])
  const allTicked = ids.length > 0 && ticked.length === ids.length

  const toggle = (id: string) => {
    setTicked(current =>
      current.includes(id)
        ? current.filter(other => other !== id)
        : [...current, id],
    )
  }

  const tickAll = () => {
    setTicked(allTicked ? [] : ids)
  }

  const clear = () => {
    setTicked([])
  }

  return { ticked, allTicked, toggle, tickAll, clear }
}
