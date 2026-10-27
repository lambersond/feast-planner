import { act, renderHook, waitFor } from '@testing-library/react'
import {
  loadHouseholdState,
  resetHouseholdState,
  updateHousehold,
  updateHouseholdState,
  useHouseholdState,
} from './household-state'
import { householdState } from '@/utils/household-fixtures'
import type { Household, HouseholdState } from '@/schemas/household-schema'

const HOUSEHOLD: Household = {
  id: 7,
  name: '',
  displayName: 'Alex and Sam',
  members: [1, 2, 3, 4].map(userId => ({
    userId,
    name: `Member ${userId}`,
    image: '',
    owner: userId === 1,
    you: userId === 1,
    joinedAt: `2026-10-0${userId}T10:00:00.000Z`,
  })),
  invites: [
    {
      id: 40,
      email: 'kim@example.com',
      invitedBy: 'Member 1',
      expiresAt: '2026-11-07T10:00:00.000Z',
      canCancel: true,
    },
  ],
  youOwn: true,
  full: true,
}

const STATE: HouseholdState = householdState({ household: HOUSEHOLD })

// Answers to GET /api/household, each held until it's let go
let answers: {
  resolve: (state: HouseholdState) => void
  reject: VoidFunction
}[]

beforeEach(() => {
  resetHouseholdState()
  answers = []
  globalThis.fetch = jest.fn(
    () =>
      new Promise((resolve, reject) => {
        answers.push({
          resolve: state =>
            resolve({ ok: true, status: 200, json: async () => state }),
          reject: () => reject(new TypeError('Failed to fetch')),
        })
      }),
  ) as never
})

const answer = (index: number, state: HouseholdState) =>
  act(async () => answers[index].resolve(state))

describe('components/household/household-state', () => {
  it('asks once for everyone showing it at the same time', async () => {
    const { result } = renderHook(() => [
      useHouseholdState(),
      useHouseholdState(),
    ])

    expect(globalThis.fetch).toHaveBeenCalledTimes(1)
    await answer(0, STATE)

    expect(result.current).toEqual([
      { status: 'ready', state: STATE },
      { status: 'ready', state: STATE },
    ])
  })

  it('doesn’t let a load that started before a change undo it', async () => {
    const { result } = renderHook(() => useHouseholdState())
    await answer(0, STATE)

    const stale = loadHouseholdState()
    act(() =>
      updateHouseholdState(state => ({ ...state, household: undefined })),
    )
    await answer(1, STATE)
    await stale

    expect(result.current).toEqual({
      status: 'ready',
      state: householdState(),
    })
  })

  it('loads afresh after a change, rather than joining the load before it', async () => {
    renderHook(() => useHouseholdState())
    await answer(0, STATE)
    loadHouseholdState()

    act(() => updateHouseholdState(state => state))
    loadHouseholdState()

    expect(globalThis.fetch).toHaveBeenCalledTimes(3)
  })

  it('keeps what’s shown when loading it again fails', async () => {
    const { result } = renderHook(() => useHouseholdState())
    await answer(0, STATE)

    loadHouseholdState()
    await act(async () => answers[1].reject())

    expect(result.current).toEqual({ status: 'ready', state: STATE })
  })

  it('says what went wrong when it’s never loaded', async () => {
    const { result } = renderHook(() => useHouseholdState())

    await act(async () => answers[0].reject())

    await waitFor(() =>
      expect(result.current).toEqual({
        status: 'error',
        message:
          'Your household couldn’t be loaded. Refresh the page to try again.',
      }),
    )
  })

  it('works out again whether the household is full after a change', async () => {
    const { result } = renderHook(() => useHouseholdState())
    await answer(0, STATE)

    act(() => updateHousehold(household => ({ ...household, invites: [] })))

    expect(result.current).toMatchObject({
      state: { household: { invites: [], full: false } },
    })
  })
})
