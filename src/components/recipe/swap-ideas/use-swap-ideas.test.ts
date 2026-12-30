import { act, renderHook } from '@testing-library/react'
import { useSwapIdeas } from './use-swap-ideas'
import type { SwapAnswers } from './types'

const IDEAS = {
  ideas: [{ line: 0, use: 'Ground turkey', insteadOf: 'ground beef' }],
  cut: false,
}
const NAMES = ['ground beef']

// Answers to the requests sent, each given when the test says
function heldFetch() {
  const gives: ((status: number, body: unknown) => void)[] = []
  globalThis.fetch = jest.fn(
    () =>
      new Promise(resolve => {
        gives.push((status, body) =>
          resolve({
            ok: status < 400,
            status,
            json: () => Promise.resolve(body),
          }),
        )
      }),
  ) as never
  return (status: number, body: unknown) =>
    act(async () => gives.shift()?.(status, body))
}

const asked = (hook: { current: ReturnType<typeof useSwapIdeas> }) =>
  act(() => {
    void hook.current.ask('healthier', NAMES, 0)
  })

afterEach(() => {
  jest.restoreAllMocks()
})

describe('useSwapIdeas', () => {
  it('sends the same ask once while it waits, though what’s shown was cleared meanwhile, or another panel sharing its answers asks it', async () => {
    const give = heldFetch()
    const answers: SwapAnswers = new Map()
    const panel = renderHook(() => useSwapIdeas(3, answers))
    asked(panel.result)
    act(() => panel.result.current.clear())
    asked(panel.result)
    // The row's panel closed and opened again, as in the recipe form
    panel.unmount()
    const reopened = renderHook(() => useSwapIdeas(3, answers))
    asked(reopened.result)

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(reopened.result.current.asking).toBe('healthier')
    await give(200, IDEAS)
    expect(reopened.result.current.shown).toEqual({
      goal: 'healthier',
      line: 0,
      ...IDEAS,
    })
  })

  it('asks again once an ask got no answer', async () => {
    const give = heldFetch()
    const { result } = renderHook(() => useSwapIdeas(3))
    asked(result)
    await give(502, { message: 'Try again.' })
    expect(result.current.error).toBe('Try again.')

    asked(result)

    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
