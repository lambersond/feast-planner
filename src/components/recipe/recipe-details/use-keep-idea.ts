import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { flushSync } from 'react-dom'
import { ideaKey } from '../swap-ideas/utils'
import { asKept, withKept } from './utils'
import { useOffline } from '@/hooks/use-connectivity'
import { saveSwaps } from '@/utils/pantry-api'
import type { IdeaKeeper, KeepFailure } from './types'
import type { SwapIdea, SwapToSave, YourSwapsView } from '@/schemas/types'

/**
 * Keep on a swap idea, which keeps it as the person's swap for its line's
 * need, in place of any kept for it, with the kitchen's other swaps for
 * the recipe, as Your swaps saves them all. One at a time: while one's
 * kept, it spins and the rest wait. Once it's kept, it shows so straight
 * away, with focus on that, and the page reloads its server data. Why it
 * wasn't shows under it, in the API's words, with focus back on its Keep,
 * until another answer's shown. Keeping needs the internet.
 */
export function useKeepIdea({
  recipeId,
  view,
}: Readonly<{ recipeId: number; view: YourSwapsView }>): IdeaKeeper {
  const router = useRouter()
  const offline = useOffline()
  const [keeping, setKeeping] = useState<string>()
  const [failure, setFailure] = useState<KeepFailure>()
  // The swaps just kept, until the page's data, which then has them, comes
  const [saved, setSaved] = useState<{
    view: YourSwapsView
    swaps: SwapToSave[]
  }>()
  const actions = useRef(new Map<string, HTMLElement>())

  const needs =
    saved?.view === view ? asKept(view.needs, saved.swaps) : view.needs

  const actionRef = (key: string) => (action: HTMLElement | null) => {
    if (action) actions.current.set(key, action)
    else actions.current.delete(key)
  }

  const keep = async (idea: SwapIdea) => {
    if (!idea.insteadOf) return
    const key = ideaKey(idea)
    const swaps = withKept(needs, idea.insteadOf, idea.use)
    setFailure(undefined)
    setKeeping(key)
    const failed = await saveSwaps(recipeId, swaps)
    // Shown, as kept or with Keep ready again, before focus moves to it
    flushSync(() => {
      setKeeping(undefined)
      if (failed) setFailure({ key, message: failed.message })
      else setSaved({ view, swaps })
    })
    actions.current.get(key)?.focus()
    if (!failed) router.refresh()
  }

  return {
    needs,
    keeping,
    failure,
    offline,
    actionRef,
    keep,
    clearFailure: () => setFailure(undefined),
  }
}
