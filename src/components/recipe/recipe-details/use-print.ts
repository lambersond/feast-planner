import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

/**
 * Printing a recipe: straight away, or, when `asks`, once the person has
 * picked which way to cook it to print. The way picked prints until the
 * browser's done printing; after that, as with the browser's own Print,
 * it's the way chosen on the page.
 */
export function usePrint(asks: boolean) {
  const [asking, setAsking] = useState(false)
  const [printing, setPrinting] = useState<string>()

  useEffect(() => {
    const printed = () => setPrinting(undefined)
    globalThis.addEventListener('afterprint', printed)
    return () => globalThis.removeEventListener('afterprint', printed)
  }, [])

  // The page shows the printout's way, and what's open over it closes, such
  // as a menu or the question, before the browser takes its picture of it
  const printWith = (method?: string) => {
    flushSync(() => {
      setAsking(false)
      setPrinting(method)
    })
    globalThis.print()
  }

  // The question waits for what Print was picked from, such as the phone's
  // More menu, to close and give focus back to its button, so it takes focus
  // from there, and gives it back there when it closes
  const ask = () => setTimeout(() => setAsking(true))

  return {
    asking,
    printing,
    print: () => (asks ? ask() : printWith()),
    printWith,
    cancel: () => setAsking(false),
  }
}
