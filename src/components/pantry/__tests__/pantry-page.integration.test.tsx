import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { PantryPage } from '../pantry-page'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { householdState } from '@/utils/household-fixtures'
import { addDays, shortWeekday, toDateKey } from '@/utils/meal-schedule'
import type { PlanScopeName } from '@/schemas/household-schema'
import type { HouseholdState, PantryItem, PantryPutBack } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))

const TODAY = toDateKey(new Date())
const TOMORROW = addDays(TODAY, 1)
// The day something already in the pantry was last said to be there
const SEEN = '2026-12-01'
// A meal since, which used what's flagged
const YESTERDAY = addDays(TODAY, -1)
const SHAKSHUKA = [{ title: 'Shakshuka', day: YESTERDAY }]

const IN_A_HOUSEHOLD = householdState({
  household: {
    id: 7,
    name: 'The Smiths',
    displayName: 'The Smiths',
    members: [],
    invites: [],
    youOwn: true,
    full: false,
  },
})

// The pantry as the API keeps it, and whose it is. Keys are names in lower
// case here: the API's own keys are tested with it.
let items: PantryItem[]
let scope: PlanScopeName
let household: HouseholdState
let nextId: number
// What the API answers a change with instead, as when it fails
let refused: { method: string; status: number; message?: string } | undefined

const stored = (id: number, name: string, seenOn = SEEN): PantryItem => ({
  id,
  name,
  key: name.toLowerCase(),
  seenOn,
})

const json = (data: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  })

const body = (init?: RequestInit) => JSON.parse(String(init?.body ?? '{}'))

// What meals used since it was last said to be there, as the API flags it
const flagged = (id: number, name: string): PantryItem => ({
  ...stored(id, name),
  usedIn: SHAKSHUKA,
})

// An add, as the API makes it: what's new goes in, from A to Z, with what
// Undo puts back of it, and what the pantry has already is named as it has
// it. It answers without the meals that used each thing, as only loading
// the pantry says.
function add(names: string[], seenOn: string, putBack: PantryPutBack) {
  const added: string[] = []
  const already: string[] = []
  for (const written of names) {
    const name = written[0].toUpperCase() + written.slice(1)
    const had = items.find(item => item.key === name.toLowerCase())
    if (had) {
      already.push(had.name)
    } else {
      added.push(name)
      nextId += 1
      items = [...items, { ...stored(nextId, name, seenOn), ...putBack }]
    }
  }
  items = items.toSorted((a, b) => a.name.localeCompare(b.name))
  const answered = items.map(item => ({ ...item, usedIn: undefined }))
  return json({ items: answered, scope, added, already }, 201)
}

// Still have, which marks things seen today, Always have, or all of
// something's dates
function change(url: string, sent: Record<string, unknown>) {
  const id = Number(url.split('/').at(-1))
  const changed =
    'storedOn' in sent
      ? {
          storedOn: String(sent.storedOn),
          expiresOn: sent.expiresOn as string | undefined,
        }
      : { always: Boolean(sent.always) }
  items = items.map(item => {
    if (Array.isArray(sent.ids) && sent.ids.includes(item.id)) {
      return { ...item, seenOn: String(sent.today), usedIn: undefined }
    }
    return item.id === id ? { ...item, ...changed } : item
  })
  return json({}, 204)
}

function answer(url: string, init?: RequestInit) {
  if (url === '/api/household') return json(household)
  if (refused && refused.method === init?.method) {
    return json({ message: refused.message }, refused.status)
  }
  if (init?.method === 'POST') {
    const { names, seenOn, ...putBack } = body(init)
    return add(names, seenOn, putBack)
  }
  if (init?.method === 'PATCH') return change(url, body(init))
  if (init?.method === 'DELETE') {
    const id = Number(url.split('/').at(-1))
    items = items.filter(item => item.id !== id)
    return json({}, 204)
  }
  return json({ items, scope })
}

// The changes sent, with what each carried
const changes = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method)
    .map(([url, init]) => [init?.method, url, init?.body && body(init)])

const rows = () =>
  within(screen.getByRole('list', { name: /^In your pantry/ }))
    .getAllByRole('listitem')
    .map(row => row.firstChild?.textContent)

const usedUp = (name: string) =>
  screen.getByRole('button', { name: `Used up: ${name}` })

const card = () => screen.getByRole('region', { name: 'Check these' })
const checkRows = () =>
  within(card())
    .getAllByRole('listitem')
    .map(row => row.firstChild?.textContent)

// ⋮ on Yogurt's row, then Edit dates, which opens its dates panel
async function openDates(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', { name: 'More for Yogurt' }),
  )
  await user.click(screen.getByRole('button', { name: 'Edit dates' }))
  return screen.findByRole('dialog', { name: 'Dates for Yogurt' })
}

const dateField = (panel: HTMLElement, label: string) =>
  within(panel).getByLabelText(label)

// What a field was described as when focus last landed on it. A screen
// reader reads that out then, and not again if it changes after.
function describedOnFocus(input: HTMLElement) {
  let described = ''
  input.addEventListener('focus', () => {
    const ids = input.getAttribute('aria-describedby')?.split(' ') ?? []
    described = ids
      .map(id => document.querySelector(`#${id}`)?.textContent)
      .join(' ')
  })
  return () => described
}

// How many times the pantry was loaded
const loads = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([url]) => String(url).startsWith('/api/pantry?')).length

// Each speech recognition made, the last of which is listening
const recognitions: FakeRecognition[] = []

// A browser's speech recognition, which the test speaks into. How it's
// listened to is tested with dictation itself.
class FakeRecognition extends EventTarget {
  start = jest.fn()
  stop = jest.fn(() => this.dispatchEvent(new Event('end')))
  abort = jest.fn()

  constructor() {
    super()
    recognitions.push(this)
  }

  // What's being said, which can still change
  hear(transcript: string) {
    const results = [Object.assign([{ transcript }], { isFinal: false })]
    act(() => {
      this.dispatchEvent(Object.assign(new Event('result'), { results }))
    })
  }

  fail(error: string) {
    act(() => {
      this.dispatchEvent(Object.assign(new Event('error'), { error }))
      this.dispatchEvent(new Event('end'))
    })
  }
}

const speech = globalThis as { SpeechRecognition?: unknown }

beforeEach(() => {
  resetHouseholdState()
  forgetPlanScope()
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  items = [stored(1, 'Cumin'), stored(2, 'Olive oil'), stored(3, 'Rice')]
  scope = 'me'
  household = householdState()
  nextId = 100
  refused = undefined
  globalThis.fetch = jest.fn(answer) as never
})

afterEach(() => {
  delete speech.SpeechRecognition
  globalThis.history.replaceState({}, '', '/')
})

describe('the pantry page', () => {
  it('adds what’s typed, saying what was added and what was there already', async () => {
    items = [stored(2, 'Olive oil')]
    scope = 'household'
    household = IN_A_HOUSEHOLD
    const user = userEvent.setup()
    render(<PantryPage />)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Pantry' }),
    ).toBeVisible()
    expect(await screen.findByText('Shared with The Smiths.')).toBeVisible()
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `/api/pantry?today=${TODAY}`,
      expect.anything(),
    )

    const field = screen.getByRole('textbox', { name: 'Add what you have' })
    // This browser can't recognise speech, so there's no microphone
    expect(
      screen.queryByRole('button', { name: 'Dictate' }),
    ).not.toBeInTheDocument()
    await user.type(field, 'rice, olive oil, cumin{Enter}')

    expect(
      await screen.findByText(
        'Added rice and cumin to your pantry. Olive oil was already there.',
      ),
    ).toBeVisible()
    expect(rows()).toEqual(['Cumin', 'Olive oil', 'Rice'])
    expect(changes()).toEqual([
      [
        'POST',
        '/api/pantry/items',
        { names: ['rice', 'olive oil', 'cumin'], seenOn: TODAY },
      ],
    ])
    // Ready for the next
    expect(field).toHaveValue('')
    expect(field).toHaveFocus()
  })

  it.each([
    [
      'in the API’s words',
      422,
      'Your pantry has room for 1 more. Add fewer, or take some out.',
      'Your pantry has room for 1 more. Add fewer, or take some out.',
    ],
    [
      'where it doesn’t say',
      500,
      undefined,
      'That couldn’t be saved. Try again.',
    ],
  ])(
    'says why an add failed, %s, keeping what’s written',
    async (_, status, message, said) => {
      refused = { method: 'POST', status, message }
      const user = userEvent.setup()
      render(<PantryPage />)

      const field = await screen.findByRole('textbox', {
        name: 'Add what you have',
      })
      await user.type(field, 'oats, flour{Enter}')

      expect(await screen.findByRole('alert')).toHaveTextContent(said)
      expect(field).toHaveValue('oats, flour')
      expect(rows()).toEqual(['Cumin', 'Olive oil', 'Rice'])
    },
  )

  it('leaves what one add can’t take in the field, saying so, after what’s written while it’s saved', async () => {
    let answerAdd: VoidFunction | undefined
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return answer(url, init)
      const added = answer(url, init)
      return new Promise(resolve => {
        answerAdd = () => resolve(added)
      })
    }) as never
    const names = Array.from({ length: 51 }, (_, index) => `Thing ${index + 1}`)
    const user = userEvent.setup()
    render(<PantryPage />)

    const field = await screen.findByRole('textbox', {
      name: 'Add what you have',
    })
    await user.click(field)
    await user.paste(names.join(', '))
    await user.keyboard('{Enter}')
    await user.type(field, ', oats')
    await act(async () => answerAdd?.())

    expect(
      await screen.findByText(
        'Added 50 things to your pantry. You can add up to 50 at once, so the rest are left to add.',
      ),
    ).toBeVisible()
    expect(field).toHaveValue('Thing 51, oats')
    expect(changes()).toEqual([
      [
        'POST',
        '/api/pantry/items',
        { names: names.slice(0, 50), seenOn: TODAY },
      ],
    ])
  })

  it('adds what’s said after what’s written, then goes back to the microphone', async () => {
    speech.SpeechRecognition = FakeRecognition
    const user = userEvent.setup()
    render(<PantryPage />)
    const field = await screen.findByRole('textbox', {
      name: 'Add what you have',
    })
    const microphone = screen.getByRole('button', { name: 'Dictate' })
    await user.type(field, 'oats{Enter}')
    const said = await screen.findByText('Added oats to your pantry.')
    await user.type(field, 'flour, ')

    await user.click(microphone)

    expect(microphone).toHaveAttribute('aria-pressed', 'true')
    expect(said).toHaveTextContent(
      'Listening… pause or say “next” between things',
    )
    recognitions.at(-1)?.hear('Sugar next honey.')
    expect(field).toHaveValue('flour, Sugar, honey')

    // Once it stops, what the last add said has gone, as on the shopping list
    await user.click(microphone)
    expect(microphone).toHaveAttribute('aria-pressed', 'false')
    expect(said).toBeEmptyDOMElement()

    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(
      await screen.findByText('Added flour, sugar and honey to your pantry.'),
    ).toBeVisible()
    expect(changes().at(-1)).toEqual([
      'POST',
      '/api/pantry/items',
      { names: ['flour', 'Sugar', 'honey'], seenOn: TODAY },
    ])
    expect(field).toHaveValue('')
    // Not the field, which would open a phone's keyboard
    expect(microphone).toHaveFocus()
  })

  it('says what went wrong with dictation, until something’s typed', async () => {
    speech.SpeechRecognition = FakeRecognition
    const user = userEvent.setup()
    render(<PantryPage />)
    const field = await screen.findByRole('textbox', {
      name: 'Add what you have',
    })
    await user.click(screen.getByRole('button', { name: 'Dictate' }))

    recognitions.at(-1)?.fail('not-allowed')

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Feast Planner can’t use the microphone.',
    )
    await user.type(field, 'r')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('takes out what’s used up at once, and Undo puts it back as it was', async () => {
    items = [
      stored(1, 'Cumin'),
      {
        ...stored(2, 'Olive oil'),
        always: true,
        storedOn: SEEN,
        expiresOn: TOMORROW,
      },
      stored(3, 'Rice'),
    ]
    const user = userEvent.setup()
    render(<PantryPage />)

    await user.click(
      await screen.findByRole('button', { name: 'Used up: Olive oil' }),
    )

    // Gone straight away, with focus on the next row
    expect(rows()).toEqual(['Cumin', 'Rice'])
    expect(usedUp('Rice')).toHaveFocus()
    // Said with Undo, kept in sight at the bottom of the screen, wherever
    // the row was
    const undo = screen.getByRole('button', { name: 'Undo' })
    expect(undo.closest('[role="status"]')).toHaveTextContent(
      'Took olive oil out of your pantry.',
    )
    expect(undo.closest('.sticky')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'In your pantry (2)' }),
    ).toBeVisible()

    // Back with its own days, still always here, and focus on it
    await user.click(undo)
    expect(
      await screen.findByRole('button', { name: 'Used up: Olive oil' }),
    ).toHaveFocus()
    expect(rows()).toEqual([
      'Cumin',
      'Olive oil, Always have, Expires tomorrow',
      'Rice',
    ])
    expect(
      screen.queryByRole('button', { name: 'Undo' }),
    ).not.toBeInTheDocument()
    expect(changes()).toEqual([
      ['DELETE', '/api/pantry/items/2', undefined],
      [
        'POST',
        '/api/pantry/items',
        {
          names: ['Olive oil'],
          seenOn: SEEN,
          always: true,
          storedOn: SEEN,
          expiresOn: TOMORROW,
        },
      ],
    ])

    // The last row's focus goes to the one before
    await user.click(usedUp('Rice'))
    expect(usedUp('Olive oil')).toHaveFocus()
  })

  // As the API keys a pantry's "Pepper" as black pepper
  it('puts focus on what Undo put back, though another thing has its key', async () => {
    items = [
      stored(1, 'Black pepper'),
      { ...stored(2, 'Pepper'), key: 'black pepper' },
    ]
    const user = userEvent.setup()
    render(<PantryPage />)

    await user.click(
      await screen.findByRole('button', { name: 'Used up: Pepper' }),
    )
    await user.click(screen.getByRole('button', { name: 'Undo' }))

    expect(
      await screen.findByRole('button', { name: 'Used up: Pepper' }),
    ).toHaveFocus()
  })

  it('keeps out what’s taken out while an add is being saved', async () => {
    let answerAdd: VoidFunction | undefined
    globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') return answer(url, init)
      // The pantry as the add left it, before Rice is taken out
      const added = answer(url, init)
      return new Promise(resolve => {
        answerAdd = () => resolve(added)
      })
    }) as never
    const user = userEvent.setup()
    render(<PantryPage />)

    await user.type(
      await screen.findByRole('textbox', { name: 'Add what you have' }),
      'oats{Enter}',
    )
    await user.click(usedUp('Rice'))
    await act(async () => answerAdd?.())

    expect(await screen.findByText('Added oats to your pantry.')).toBeVisible()
    expect(rows()).toEqual(['Cumin', 'Oats', 'Olive oil'])
  })

  it('loads the pantry again once a change is saved, at the latest as the page is hidden, for the copy saved of it, which the list shows offline, to have it', async () => {
    const user = userEvent.setup()
    render(<PantryPage />)

    await user.click(
      await screen.findByRole('button', { name: 'Used up: Rice' }),
    )
    // Once taking it out is saved
    await act(() => new Promise(resolve => setTimeout(resolve, 0)))
    expect(loads()).toBe(1)
    jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')

    try {
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })

      expect(loads()).toBe(2)
    } finally {
      jest.restoreAllMocks()
    }
  })

  it('puts a row back when taking it out can’t be saved', async () => {
    refused = { method: 'DELETE', status: 500 }
    const user = userEvent.setup()
    render(<PantryPage />)

    await user.click(
      await screen.findByRole('button', { name: 'Used up: Rice' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That couldn’t be saved. Try again.',
    )
    expect(rows()).toEqual(['Cumin', 'Olive oil', 'Rice'])
    expect(
      screen.queryByRole('button', { name: 'Undo' }),
    ).not.toBeInTheDocument()
  })

  it('says how to start once nothing’s left, with focus on adding', async () => {
    items = [stored(1, 'Cumin')]
    const user = userEvent.setup()
    render(<PantryPage />)

    await user.click(
      await screen.findByRole('button', { name: 'Used up: Cumin' }),
    )

    expect(
      screen.getByRole('heading', { name: 'Nothing here yet.' }),
    ).toBeVisible()
    expect(
      screen.getByText(
        'Add what you have at home, and your shopping list will leave it off.',
      ),
    ).toBeVisible()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'Add what you have' }),
    ).toHaveFocus()
  })

  it('links back to Plan meals when it was opened from there', async () => {
    globalThis.history.replaceState({}, '', '/pantry?from=planner')
    render(<PantryPage />)

    expect(
      await screen.findByRole('link', { name: 'Plan meals' }),
    ).toHaveAttribute('href', '/plan')
    expect(
      screen.queryByRole('link', { name: 'Shopping list' }),
    ).not.toBeInTheDocument()
  })

  describe('dates', () => {
    const NOT_STORED = 'Pick the day it was stored, up to today.'
    const HALF_TYPED = 'Check the expiry date.'

    beforeEach(() => {
      items = [
        stored(1, 'Cumin'),
        { ...stored(2, 'Yogurt'), storedOn: YESTERDAY },
      ]
    })

    it('shows one date on each row, and Edit dates changes it, with focus back on ⋮', async () => {
      const user = userEvent.setup()
      render(<PantryPage />)

      expect(await screen.findByText('Stored yesterday')).toBeVisible()
      expect(rows()).toEqual(['Cumin', 'Yogurt, Stored yesterday'])

      const panel = await openDates(user)
      expect(panel).toContainElement(document.activeElement as HTMLElement)
      expect(dateField(panel, 'Stored on')).toHaveValue(YESTERDAY)
      expect(dateField(panel, 'Expires on')).toHaveValue('')

      await user.type(dateField(panel, 'Expires on'), TOMORROW)
      await user.click(within(panel).getByRole('button', { name: 'Save' }))

      expect(await screen.findByText('Expires tomorrow')).toBeVisible()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(rows()).toEqual(['Cumin', 'Yogurt, Expires tomorrow'])
      expect(
        screen.getByRole('button', { name: 'More for Yogurt' }),
      ).toHaveFocus()
      expect(changes()).toEqual([
        [
          'PATCH',
          '/api/pantry/items/2',
          { storedOn: YESTERDAY, expiresOn: TOMORROW },
        ],
      ])
    })

    it('No expiry date empties Expires on, and Save sends none', async () => {
      items = [
        { ...stored(2, 'Yogurt'), storedOn: YESTERDAY, expiresOn: TOMORROW },
      ]
      const user = userEvent.setup()
      render(<PantryPage />)

      const panel = await openDates(user)
      await user.click(
        within(panel).getByRole('button', { name: 'No expiry date' }),
      )

      // Its button goes, so focus goes to Save, not to a date field, which
      // a phone could open its calendar for
      const save = within(panel).getByRole('button', { name: 'Save' })
      expect(dateField(panel, 'Expires on')).toHaveValue('')
      expect(save).toHaveFocus()
      expect(
        within(panel).queryByRole('button', { name: 'No expiry date' }),
      ).not.toBeInTheDocument()

      await user.click(save)

      expect(await screen.findByText('Stored yesterday')).toBeVisible()
      expect(changes()).toEqual([
        ['PATCH', '/api/pantry/items/2', { storedOn: YESTERDAY }],
      ])
    })

    it.each([
      [
        'Stored on emptied',
        'Stored on',
        NOT_STORED,
        (input: HTMLElement, user: ReturnType<typeof userEvent.setup>) =>
          user.clear(input),
      ],
      [
        // A date field's value is '' until a whole date is typed, and jsdom
        // never says one's half typed, so this says it
        'Expires on half typed',
        'Expires on',
        HALF_TYPED,
        (input: HTMLElement) => {
          Object.defineProperty(input, 'validity', {
            value: { badInput: true },
          })
        },
      ],
    ])(
      'says what’s wrong with %s, with focus on it, and sends nothing',
      async (_, label, said, spoil) => {
        const user = userEvent.setup()
        render(<PantryPage />)

        const panel = await openDates(user)
        const input = dateField(panel, label)
        const heard = describedOnFocus(input)
        await spoil(input, user)
        await user.click(within(panel).getByRole('button', { name: 'Save' }))

        expect(within(panel).getByText(said)).toBeVisible()
        expect(input).toHaveFocus()
        expect(heard()).toContain(said)
        expect(screen.getByRole('dialog')).toBe(panel)
        expect(changes()).toEqual([])
      },
    )

    it('keeps the panel open with both dates when Save fails, saying why', async () => {
      refused = { method: 'PATCH', status: 500 }
      const user = userEvent.setup()
      render(<PantryPage />)

      const panel = await openDates(user)
      await user.type(dateField(panel, 'Expires on'), TOMORROW)
      await user.click(within(panel).getByRole('button', { name: 'Save' }))

      expect(await within(panel).findByRole('alert')).toHaveTextContent(
        'That couldn’t be saved. Try again.',
      )
      expect(dateField(panel, 'Stored on')).toHaveValue(YESTERDAY)
      expect(dateField(panel, 'Expires on')).toHaveValue(TOMORROW)
      expect(rows()).toEqual(['Cumin', 'Yogurt, Stored yesterday'])
    })
  })

  describe('checking what meals used', () => {
    beforeEach(() => {
      items = [
        stored(1, 'Cumin'),
        flagged(2, 'Eggs'),
        flagged(3, 'Onions'),
        stored(4, 'Rice'),
      ]
    })

    it('asks about what meals used since, and Still have all says the pantry still has it all, today', async () => {
      const user = userEvent.setup()
      render(<PantryPage />)

      const day = shortWeekday(YESTERDAY)
      expect(
        await screen.findByRole('region', { name: 'Check these' }),
      ).toBeVisible()
      expect(checkRows()).toEqual([
        `Eggs: used in Shakshuka on ${day}`,
        `Onions: used in Shakshuka on ${day}`,
      ])
      expect(rows()).toEqual(['Cumin', 'Eggs, Check', 'Onions, Check', 'Rice'])

      await user.click(screen.getByRole('button', { name: 'Still have all 2' }))

      expect(
        screen.queryByRole('region', { name: 'Check these' }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole('heading', { level: 1, name: 'Pantry' }),
      ).toHaveFocus()
      expect(rows()).toEqual(['Cumin', 'Eggs', 'Onions', 'Rice'])
      expect(changes()).toEqual([
        ['PATCH', '/api/pantry/items', { ids: [2, 3], today: TODAY }],
      ])
    })

    it('takes what’s always here off the card, with focus on the next row, and the row’s menu turns it off again', async () => {
      const user = userEvent.setup()
      render(<PantryPage />)

      await user.click(
        within(
          await screen.findByRole('region', { name: 'Check these' }),
        ).getByRole('button', { name: 'Always have: Eggs' }),
      )

      expect(checkRows()).toEqual([
        `Onions: used in Shakshuka on ${shortWeekday(YESTERDAY)}`,
      ])
      expect(
        screen.getByRole('button', { name: 'Still have: Onions' }),
      ).toHaveFocus()
      expect(rows()).toEqual([
        'Cumin',
        'Eggs, Always have',
        'Onions, Check',
        'Rice',
      ])

      await user.click(screen.getByRole('button', { name: 'More for Eggs' }))
      const turnOff = await screen.findByRole('button', {
        name: 'Turn off Always have',
      })
      // As big as a finger needs
      expect(turnOff).toHaveClass('min-h-11')
      await user.click(turnOff)

      expect(rows()).toEqual(['Cumin', 'Eggs', 'Onions, Check', 'Rice'])
      expect(changes()).toEqual([
        ['PATCH', '/api/pantry/items/2', { always: true }],
        ['PATCH', '/api/pantry/items/2', { always: false }],
      ])
    })

    it('puts a row back on the card when Still have can’t be saved', async () => {
      refused = { method: 'PATCH', status: 500 }
      const user = userEvent.setup()
      render(<PantryPage />)

      await user.click(
        await screen.findByRole('button', { name: 'Still have: Eggs' }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That couldn’t be saved. Try again.',
      )
      expect(checkRows()).toHaveLength(2)
    })

    it('keeps asking once something’s added, or put back with Undo, though the answer doesn’t say what meals used', async () => {
      const user = userEvent.setup()
      render(<PantryPage />)

      await user.type(
        await screen.findByRole('textbox', { name: 'Add what you have' }),
        'oats{Enter}',
      )
      expect(
        await screen.findByText('Added oats to your pantry.'),
      ).toBeVisible()
      expect(checkRows()).toHaveLength(2)

      await user.click(
        within(card()).getByRole('button', { name: 'Used up: Eggs' }),
      )
      expect(checkRows()).toHaveLength(1)
      expect(
        screen.getByRole('button', { name: 'Still have: Onions' }),
      ).toHaveFocus()

      await user.click(screen.getByRole('button', { name: 'Undo' }))
      expect(
        await screen.findByRole('button', { name: 'Still have: Eggs' }),
      ).toBeVisible()
      expect(checkRows()).toHaveLength(2)
    })
  })
})
