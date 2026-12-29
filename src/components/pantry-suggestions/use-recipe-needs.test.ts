import { act, renderHook, waitFor } from '@testing-library/react'
import { useRecipeNeeds } from './use-recipe-needs'
import { usePlanToLoad } from '@/hooks/plan-scope'
import type { RecipeNeeds } from '@/schemas/types'

jest.mock('@/hooks/plan-scope', () => ({ usePlanToLoad: jest.fn() }))

const needsOf = (match: string): RecipeNeeds => ({
  recipes: [
    {
      recipeId: 1,
      listed: true,
      needs: [{ match, name: match, canAdd: true }],
    },
  ],
  partial: false,
})

// How the API answers, as it changes
const answers = (body: RecipeNeeds | 'failing') =>
  jest.mocked(globalThis.fetch).mockResolvedValue({
    ok: body !== 'failing',
    status: body === 'failing' ? 500 : 200,
    json: () => Promise.resolve(body === 'failing' ? {} : body),
  } as Response)

const comesBackIntoView = () =>
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })

// The browser saying it's online, or offline, as it changes
const goes = (now: 'online' | 'offline') =>
  act(() => {
    online = now === 'online'
    globalThis.dispatchEvent(new Event(now))
  })

// Stopping asking for them, or asking again, as by turning them off and on
type Ask = (rerender: (props: { enabled: boolean }) => void) => void

// Whether the browser says it's online
let online = true
// How many times the person has joined or left a household, as plans say
let householdChanges = 0

beforeEach(() => {
  online = true
  householdChanges = 0
  jest
    .mocked(usePlanToLoad)
    .mockImplementation(() => ({ scope: 'household', householdChanges }))
  jest.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online)
  globalThis.fetch = jest.fn()
  answers(needsOf('rice'))
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('components/pantry-suggestions/use-recipe-needs', () => {
  it('asks for nothing until enabled, then loads them', async () => {
    const { result, rerender } = renderHook(
      ({ enabled }) => useRecipeNeeds(enabled),
      { initialProps: { enabled: false } },
    )
    expect(result.current.status).toBe('idle')
    expect(globalThis.fetch).not.toHaveBeenCalled()

    rerender({ enabled: true })

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.needs).toEqual(needsOf('rice').recipes)
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/pantry/recipe-needs', {
      credentials: 'include',
    })
  })

  it('loads them again quietly when the tab comes back into view, keeping what shows when that fails', async () => {
    const { result } = renderHook(() => useRecipeNeeds(true))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    answers(needsOf('pasta'))
    comesBackIntoView()
    await waitFor(() =>
      expect(result.current.needs).toEqual(needsOf('pasta').recipes),
    )

    answers('failing')
    comesBackIntoView()
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(3))
    expect(result.current.status).toBe('ready')
    expect(result.current.needs).toEqual(needsOf('pasta').recipes)
  })

  it('loads them again quietly when the person joins or leaves a household', async () => {
    const { result, rerender } = renderHook(() => useRecipeNeeds(true))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    answers(needsOf('pasta'))
    householdChanges = 1
    rerender()

    expect(result.current.status).toBe('ready')
    await waitFor(() =>
      expect(result.current.needs).toEqual(needsOf('pasta').recipes),
    )
  })

  it('loads them again quietly on reload, as once a recipe’s added', async () => {
    const { result } = renderHook(() => useRecipeNeeds(true))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    answers(needsOf('pasta'))
    act(() => result.current.reload())

    expect(result.current.status).toBe('ready')
    await waitFor(() =>
      expect(result.current.needs).toEqual(needsOf('pasta').recipes),
    )
  })

  it('says when they couldn’t be loaded, and loads them on retry', async () => {
    answers('failing')
    const { result } = renderHook(() => useRecipeNeeds(true))
    await waitFor(() => expect(result.current.status).toBe('error'))

    answers(needsOf('rice'))
    act(() => result.current.retry())

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
  })

  it.each<[string, Ask, Ask]>([
    [
      'turned back on',
      rerender => rerender({ enabled: false }),
      rerender => rerender({ enabled: true }),
    ],
    ['back online', () => goes('offline'), () => goes('online')],
  ])(
    'says they’re loading again once %s after failing',
    async (_case, stop, askAgain) => {
      answers('failing')
      const { result, rerender } = renderHook(
        ({ enabled }) => useRecipeNeeds(enabled),
        { initialProps: { enabled: true } },
      )
      await waitFor(() => expect(result.current.status).toBe('error'))
      stop(rerender)

      answers(needsOf('rice'))
      askAgain(rerender)

      expect(result.current.status).toBe('loading')
      await waitFor(() => expect(result.current.status).toBe('ready'))
    },
  )

  it('waits for a connection offline, then loads them once it’s back', async () => {
    online = false
    const { result } = renderHook(() => useRecipeNeeds(true))
    expect(result.current.status).toBe('offline')
    expect(globalThis.fetch).not.toHaveBeenCalled()

    goes('online')

    await waitFor(() => expect(result.current.status).toBe('ready'))
  })

  it('waits for a connection when it drops while they load, rather than saying they failed', async () => {
    jest.mocked(globalThis.fetch).mockImplementationOnce(() => {
      online = false
      return Promise.reject(new TypeError('Failed to fetch'))
    })
    const { result } = renderHook(() => useRecipeNeeds(true))
    await act(() => Promise.resolve())
    goes('offline')
    expect(result.current.status).toBe('offline')

    goes('online')

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
  })
})
