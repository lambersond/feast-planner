import { useEffect, useRef } from 'react'

// Focus goes to the heading when the person joins, makes or leaves a
// household, as the page under it is new
export function useFocusOnChange(householdId: number | undefined) {
  const heading = useRef<HTMLHeadingElement>(null)
  const shown = useRef(householdId)

  useEffect(() => {
    if (shown.current === householdId) return
    shown.current = householdId
    heading.current?.focus()
  }, [householdId])

  return heading
}
