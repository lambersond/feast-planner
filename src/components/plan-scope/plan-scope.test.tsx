import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { planOwner, PlanScopeSwitch } from '.'
import {
  loadHouseholdState,
  resetHouseholdState,
  updateHouseholdState,
} from '@/hooks/household-state'
import {
  choosePlanFor,
  choosePlanScope,
  forgetPlanScope,
  notePlanScope,
  usePlanFromAddress,
  usePlanScope,
  usePlanToLoad,
} from '@/hooks/plan-scope'
import { householdState as stateOf } from '@/utils/household-fixtures'
import type { Household, HouseholdState } from '@/schemas/types'

jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}))

const replace = jest.fn()

// The page's address, as a notice about the household's plan opens it
function opensAt(path: string) {
  const url = new URL(path, 'https://www.feastplanner.app')
  jest.mocked(usePathname).mockReturnValue(url.pathname)
  jest
    .mocked(useSearchParams)
    .mockReturnValue(url.searchParams as ReturnType<typeof useSearchParams>)
}

const HOUSEHOLD: Household = {
  id: 7,
  name: 'The Testers',
  displayName: 'The Testers',
  members: [],
  invites: [],
  youOwn: true,
  full: false,
}

const IN_ONE: HouseholdState = stateOf({ household: HOUSEHOLD })
const IN_NONE: HouseholdState = stateOf()

let householdState: HouseholdState | undefined

const householdLoads = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([url]) => url === '/api/household').length

beforeEach(() => {
  localStorage.clear()
  opensAt('/week')
  jest.mocked(useRouter).mockReturnValue({ replace } as never)
  resetHouseholdState()
  forgetPlanScope()
  householdState = IN_ONE
  const counted = renderHook(() => usePlanToLoad())
  changesBefore = counted.result.current.householdChanges
  counted.unmount()
  globalThis.fetch = jest.fn((url: string) =>
    url === '/api/household' && householdState
      ? Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(householdState),
        })
      : Promise.reject(new Error(`Unexpected fetch: ${url}`)),
  ) as never
})

afterEach(() => {
  jest.restoreAllMocks()
})

// What a page using the switch would show
function Page() {
  usePlanFromAddress()
  const plan = usePlanScope()
  return (
    <>
      <p>{`asks for ${plan.scope}, changes ${plan.householdChanges}`}</p>
      {plan.household && (
        <>
          <p>{planOwner(plan.scope, plan.household)}</p>
          <PlanScopeSwitch
            scope={plan.scope}
            household={plan.household}
            onChange={plan.setScope}
          />
        </>
      )}
    </>
  )
}

// The household changes counted before each test, as the count goes on
let changesBefore = 0

// What the meal plan's loader sees, which doesn't load the household, with
// the household changes counted since the test began
function Loader() {
  const { scope, householdChanges } = usePlanToLoad()
  return <p>{`loads ${scope}, changes ${householdChanges - changesBefore}`}</p>
}

const radio = (name: string) => screen.getByRole('radio', { name })

// Holds the household state's next load back until it's let go, as when a
// page's own plan comes back first
function holdHouseholdLoad() {
  let release: VoidFunction | undefined
  jest.mocked(globalThis.fetch).mockImplementation(
    () =>
      new Promise(resolve => {
        release = () =>
          resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(householdState),
          } as Response)
      }),
  )
  return () => release?.()
}

describe('components/plan-scope', () => {
  it('shows the switch in a household, on the household’s plan at first', async () => {
    render(<Page />)

    expect(
      await screen.findByRole('group', { name: 'Plan for' }),
    ).toBeInTheDocument()
    expect(radio('Household')).toBeChecked()
    expect(radio('Just me')).not.toBeChecked()
    expect(radio('Household').closest('label')).toHaveAttribute(
      'title',
      'The Testers',
    )
    expect(screen.getByText('For The Testers')).toBeInTheDocument()
    expect(screen.getByText(/^asks for household/)).toBeInTheDocument()
  })

  it('has no switch out of a household', async () => {
    householdState = IN_NONE
    render(<Page />)

    await act(async () => {})
    expect(screen.getByText(/^asks for household/)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
  })

  it('has no switch until the household is known', async () => {
    householdState = undefined
    render(<Page />)

    await act(async () => {})
    expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
  })

  it('remembers the plan chosen on this device', async () => {
    const { unmount } = render(<Page />)
    await userEvent.click(await screen.findByRole('radio', { name: 'Just me' }))

    expect(radio('Just me')).toBeChecked()
    expect(screen.getByText('Just for you')).toBeInTheDocument()
    expect(localStorage.getItem('feast-planner:plan-scope')).toBe('me')

    unmount()
    render(<Page />)
    expect(await screen.findByRole('radio', { name: 'Just me' })).toBeChecked()
  })

  it('keeps the choice for the visit when storage is blocked', async () => {
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Blocked')
    })
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Blocked')
    })
    render(<Page />)

    await userEvent.click(await screen.findByRole('radio', { name: 'Just me' }))

    expect(radio('Just me')).toBeChecked()
    act(() => choosePlanScope('household'))
  })

  it('tells the loader which plan to load, without loading the household', () => {
    localStorage.setItem('feast-planner:plan-scope', 'me')
    render(<Loader />)

    expect(screen.getByText('loads me, changes 0')).toBeInTheDocument()
    act(() => choosePlanScope('household'))
    expect(screen.getByText('loads household, changes 0')).toBeInTheDocument()
    expect(householdLoads()).toBe(0)
  })

  it('hides the switch when the household’s plan was asked for and the person’s own came back', async () => {
    render(<Page />)
    await screen.findByRole('group', { name: 'Plan for' })
    const loadsBefore = householdLoads()

    act(() => notePlanScope('household', 'me'))

    expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
    expect(screen.queryByText('For The Testers')).toBeNull()
    // The household state still had them in one, so it's loaded again
    expect(householdLoads()).toBe(loadsBefore + 1)

    act(() => notePlanScope('household', 'household'))
    expect(screen.getByRole('group', { name: 'Plan for' })).toBeInTheDocument()
  })

  it('keeps the switch when the person’s own plan was asked for', async () => {
    render(<Page />)
    await screen.findByRole('group', { name: 'Plan for' })

    act(() => notePlanScope('me', 'me'))

    expect(screen.getByRole('group', { name: 'Plan for' })).toBeInTheDocument()
  })

  it('loads plans again when the person leaves their household or joins one', async () => {
    render(
      <>
        <Page />
        <Loader />
      </>,
    )
    await screen.findByRole('group', { name: 'Plan for' })
    expect(screen.getByText('loads household, changes 0')).toBeInTheDocument()

    act(() =>
      updateHouseholdState(state => ({ ...state, household: undefined })),
    )
    expect(screen.getByText('loads household, changes 1')).toBeInTheDocument()

    act(() =>
      updateHouseholdState(state => ({ ...state, household: HOUSEHOLD })),
    )
    expect(screen.getByText('loads household, changes 2')).toBeInTheDocument()
  })

  it('loads plans again when a household is joined after a plan said there was none', async () => {
    householdState = IN_NONE
    render(<Loader />)
    act(() => notePlanScope('household', 'me'))

    const { unmount } = render(<Page />)
    await act(async () => {})
    expect(screen.getByText('loads household, changes 0')).toBeInTheDocument()
    unmount()

    // Joined on the household page, where there's no switch
    householdState = IN_ONE
    act(() =>
      updateHouseholdState(state => ({ ...state, household: HOUSEHOLD })),
    )
    render(<Page />)

    expect(
      await screen.findByText('loads household, changes 1'),
    ).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Plan for' })).toBeInTheDocument()
  })

  it('loads plans again when the household is left on a page without the switch', async () => {
    // As the bell loads it on every page
    await act(() => loadHouseholdState())
    render(<Loader />)
    expect(screen.getByText('loads household, changes 0')).toBeInTheDocument()

    act(() =>
      updateHouseholdState(state => ({ ...state, household: undefined })),
    )

    expect(screen.getByText('loads household, changes 1')).toBeInTheDocument()
  })

  it('doesn’t load again on learning which household a plan said they’re in', async () => {
    render(<Loader />)
    act(() => notePlanScope('household', 'household'))

    render(<Page />)
    await screen.findByRole('group', { name: 'Plan for' })

    expect(screen.getByText('loads household, changes 0')).toBeInTheDocument()
  })

  describe('when the person joins or leaves a household elsewhere', () => {
    // In no household, as the plans and household state loaded say
    async function inNone() {
      householdState = IN_NONE
      render(<Loader />)
      await act(() => loadHouseholdState())
      act(() => notePlanScope('household', 'me'))
      expect(screen.getByText('loads household, changes 0')).toBeInTheDocument()
    }

    it('loads plans again on joining, when a page’s plan says so before the household state', async () => {
      await inNone()

      // Joined on their phone, then a page opened here
      householdState = IN_ONE
      const release = holdHouseholdLoad()
      render(<Page />)
      act(() => notePlanScope('household', 'household'))

      expect(screen.getByText('loads household, changes 1')).toBeInTheDocument()
      await act(async () => release())
      expect(
        await screen.findByRole('group', { name: 'Plan for' }),
      ).toBeInTheDocument()
      // Counted once
      expect(screen.getByText('loads household, changes 1')).toBeInTheDocument()
    })

    it('loads plans again on joining, once, when the household state says so first', async () => {
      await inNone()

      householdState = IN_ONE
      render(<Page />)
      await screen.findByRole('group', { name: 'Plan for' })
      act(() => notePlanScope('household', 'household'))

      expect(screen.getByText('loads household, changes 1')).toBeInTheDocument()
    })

    it('loads plans again on leaving, when a page’s plan says so before the household state', async () => {
      render(
        <>
          <Page />
          <Loader />
        </>,
      )
      await screen.findByRole('group', { name: 'Plan for' })
      act(() => notePlanScope('household', 'household'))

      // Removed on another device
      householdState = IN_NONE
      const release = holdHouseholdLoad()
      act(() => notePlanScope('household', 'me'))

      expect(screen.getByText('loads household, changes 1')).toBeInTheDocument()
      // Nothing of the household shows meanwhile
      expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
      await act(async () => release())
      expect(screen.getByText('loads household, changes 1')).toBeInTheDocument()
      expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
    })

    it('loads plans again on leaving, once, when the household state says so first', async () => {
      render(
        <>
          <Page />
          <Loader />
        </>,
      )
      await screen.findByRole('group', { name: 'Plan for' })

      act(() =>
        updateHouseholdState(state => ({ ...state, household: undefined })),
      )
      act(() => notePlanScope('household', 'me'))

      expect(screen.getByText('loads household, changes 1')).toBeInTheDocument()
      expect(screen.queryByRole('group', { name: 'Plan for' })).toBeNull()
    })
  })

  describe('when the address asks for a plan', () => {
    it('shows the household’s, on a device set to Just me, and drops it from the address', async () => {
      localStorage.setItem('feast-planner:plan-scope', 'me')
      opensAt('/week?start=2026-10-25&plan=household')

      render(<Page />)

      expect(
        await screen.findByRole('radio', { name: 'Household' }),
      ).toBeChecked()
      expect(localStorage.getItem('feast-planner:plan-scope')).toBe('household')
      expect(replace).toHaveBeenCalledTimes(1)
      expect(replace).toHaveBeenCalledWith('/week?start=2026-10-25', {
        scroll: false,
      })
    })

    it('shows the person’s own with plan=me', async () => {
      opensAt('/shopping-list?plan=me')

      render(<Page />)

      expect(
        await screen.findByRole('radio', { name: 'Just me' }),
      ).toBeChecked()
      expect(localStorage.getItem('feast-planner:plan-scope')).toBe('me')
      expect(replace).toHaveBeenCalledWith('/shopping-list', { scroll: false })
    })

    it.each(['everyone', 'Household', ''])(
      'ignores plan=%s, dropping it',
      async value => {
        localStorage.setItem('feast-planner:plan-scope', 'me')
        opensAt(`/week?plan=${value}&start=2026-10-25`)

        render(<Page />)

        expect(
          await screen.findByRole('radio', { name: 'Just me' }),
        ).toBeChecked()
        expect(localStorage.getItem('feast-planner:plan-scope')).toBe('me')
        expect(replace).toHaveBeenCalledWith('/week?start=2026-10-25', {
          scroll: false,
        })
      },
    )

    it('leaves an address without one as it is', async () => {
      opensAt('/week?start=2026-10-25')

      render(<Page />)

      expect(
        await screen.findByRole('radio', { name: 'Household' }),
      ).toBeChecked()
      expect(replace).not.toHaveBeenCalled()
    })

    it('chooses it as the page changes to an address with one', async () => {
      localStorage.setItem('feast-planner:plan-scope', 'me')
      const { rerender } = render(<Page />)
      expect(
        await screen.findByRole('radio', { name: 'Just me' }),
      ).toBeChecked()

      // A notice tapped in the bell, on the page it opens
      opensAt('/week?start=2026-11-01&plan=household')
      rerender(<Page />)

      expect(
        await screen.findByRole('radio', { name: 'Household' }),
      ).toBeChecked()
      expect(replace).toHaveBeenCalledWith('/week?start=2026-11-01', {
        scroll: false,
      })
    })

    it('is chosen as a link with one is followed, so the page it opens loads it from the start', () => {
      localStorage.setItem('feast-planner:plan-scope', 'me')
      render(<Loader />)
      expect(screen.getByText('loads me, changes 0')).toBeInTheDocument()

      act(() => choosePlanFor('/week?start=2026-10-25&plan=household'))
      expect(screen.getByText('loads household, changes 0')).toBeInTheDocument()

      act(() => choosePlanFor('/shopping-list?plan=me'))
      expect(screen.getByText('loads me, changes 0')).toBeInTheDocument()

      // Other values, and links without one, leave it as it is
      act(() => choosePlanFor('/week?plan=everyone'))
      act(() => choosePlanFor('/recipes/4'))
      expect(screen.getByText('loads me, changes 0')).toBeInTheDocument()
      expect(replace).not.toHaveBeenCalled()
    })

    it('isn’t read by what opens on a page, as a meal’s page names its plan with it', () => {
      opensAt('/meals/2026-11-27/breakfast?plan=me&from=plan')

      // As Add to plan, opened on that meal's dish
      renderHook(() => usePlanScope())

      expect(localStorage.getItem('feast-planner:plan-scope')).toBeNull()
      expect(replace).not.toHaveBeenCalled()
    })

    it('isn’t read by the plan’s loader, which every page has', () => {
      localStorage.setItem('feast-planner:plan-scope', 'me')
      opensAt('/recipes/4?plan=household')

      render(<Loader />)

      expect(screen.getByText('loads me, changes 0')).toBeInTheDocument()
      expect(replace).not.toHaveBeenCalled()
    })
  })

  it('says whose plan it is', () => {
    expect(planOwner('household', HOUSEHOLD)).toBe('For The Testers')
    expect(planOwner('me', HOUSEHOLD)).toBe('Just for you')
  })
})
