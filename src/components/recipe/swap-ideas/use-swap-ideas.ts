import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { askKey } from './utils'
import { useOffline } from '@/hooks/use-connectivity'
import { errorMessage } from '@/utils/error-message'
import { fetchSwapIdeas, SWAP_IDEAS_FAILED } from '@/utils/swap-ideas-api'
import type {
  SwapAnswers,
  SwapGoal,
  SwapIdeasApi,
  SwapIdeasState,
} from './types'
import type { SwapIdeasRequest } from '@/schemas/types'

const READY: SwapIdeasState = { status: 'ready' }

// AI's answer to an ask, or why there's none
async function answerTo(
  recipeId: number,
  ask: SwapIdeasRequest,
): Promise<SwapIdeasState> {
  try {
    const answer = await fetchSwapIdeas(recipeId, ask)
    return {
      status: 'shown',
      shown: { goal: ask.goal, line: ask.line, ...answer },
    }
  } catch (error) {
    return {
      status: 'failed',
      message: errorMessage(error, SWAP_IDEAS_FAILED),
    }
  }
}

// Whether focus is still where the ask left it: on the button pressed, or
// on nothing, as once that waited; not where the person went meanwhile
const focusStayed = (pressed: Element | null) =>
  [pressed, document.body].includes(document.activeElement)

/**
 * Swap ideas for a recipe: asking for them, by goal and for one line or the
 * whole recipe, and what's shown. Each answer is kept for the visit, in
 * `kept` when it's given, as by a form whose panels come and go, so asking
 * the same again shows it at once, with no request; asking the same while
 * that's still waiting waits for it, sending nothing more. Only the latest
 * ask's answer shows, and none once what's shown is cleared. Once an ask
 * is answered, focus goes back to its button, which waited meanwhile,
 * unless the person moved it. Asking needs the internet.
 */
export function useSwapIdeas(
  recipeId: number,
  kept?: SwapAnswers,
): SwapIdeasApi {
  const offline = useOffline()
  const [state, setState] = useState(READY)
  const [own] = useState<SwapAnswers>(() => new Map())
  const answers = kept ?? own
  // Counts asks and clears, so an answer that comes after another is dropped
  const latest = useRef(0)
  const goals = useRef(new Map<SwapGoal, HTMLButtonElement>())

  const goalRef = (goal: SwapGoal) => (button: HTMLButtonElement | null) => {
    if (button) goals.current.set(goal, button)
    else goals.current.delete(goal)
  }

  // Asks, keeping the ask while it waits, so the same isn't sent again
  // meanwhile, then its answer for the visit. Why there's none isn't kept,
  // so it can be asked again
  const send = (key: string, ask: SwapIdeasRequest) => {
    const waiting = answerTo(recipeId, ask).then(answer => {
      if (answer.status === 'shown') answers.set(key, answer.shown)
      else answers.delete(key)
      return answer
    })
    answers.set(key, waiting)
    return waiting
  }

  const ask = async (goal: SwapGoal, names: string[], line?: number) => {
    latest.current += 1
    const asked = latest.current
    const key = askKey(goal, line)
    const known = answers.get(key)
    if (known && !(known instanceof Promise)) {
      setState({ status: 'shown', shown: known })
      return
    }

    const pressed = document.activeElement
    setState({ status: 'asking', goal })
    const answer = await (known ?? send(key, { goal, line, names }))
    if (latest.current !== asked) return
    // Shown, with the buttons ready again, before focus goes back
    flushSync(() => setState(answer))
    if (focusStayed(pressed)) goals.current.get(goal)?.focus()
  }

  const clear = () => {
    latest.current += 1
    setState(READY)
  }

  return {
    asking: state.status === 'asking' ? state.goal : undefined,
    shown: state.status === 'shown' ? state.shown : undefined,
    error: state.status === 'failed' ? state.message : undefined,
    offline,
    ask,
    clear,
    goalRef,
  }
}
