import { act, render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { useSession } from 'next-auth/react'
import { PantryPage } from '../pantry-page'
import { resetHouseholdState } from '@/hooks/household-state'
import { forgetPlanScope } from '@/hooks/plan-scope'
import { householdState } from '@/utils/household-fixtures'
import { toDateKey } from '@/utils/meal-schedule'
import { shrinkPhoto } from '@/utils/shrink-photo'
import type { PantryItem, ReceiptRead } from '@/schemas/types'

jest.mock('next-auth/react', () => ({ useSession: jest.fn() }))
jest.mock('next/navigation', () => ({ redirect: jest.fn() }))
// Browsers shrink photos with a canvas, which jsdom doesn't have
jest.mock('@/utils/shrink-photo', () => ({
  ...jest.requireActual('@/utils/shrink-photo'),
  shrinkPhoto: jest.fn(),
}))

const TODAY = toDateKey(new Date())

// What the AI read off the receipt, as the API answers it
const READ: ReceiptRead = {
  items: [
    { name: 'Whole milk', unsure: false },
    { name: 'Oats', unsure: true },
    { name: 'Olive oil', unsure: false },
  ],
  more: false,
}

const LIMIT =
  'AI reads up to 20 pages, photos and receipts a day for each person, and you’ve reached that today. Try again tomorrow, or type what you bought.'

// The pantry as the API keeps it. Keys are names in lower case here: the
// API's own keys are tested with it.
let items: PantryItem[]
let nextId: number
// What the API answers a receipt with
let readAnswer: () => Promise<unknown>
// What the API answers an add with instead, as when it fails
let addRefused: number | undefined

const stored = (id: number, name: string): PantryItem => ({
  id,
  name,
  key: name.toLowerCase(),
  seenOn: '2026-12-01',
})

const json = (data: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  })

const body = (init?: RequestInit) => JSON.parse(String(init?.body ?? '{}'))

// An add, as the API makes it: what's new goes in, from A to Z, and what
// the pantry has already is named as it has it
function add(names: string[], seenOn: string) {
  const added: string[] = []
  const already: string[] = []
  for (const name of names) {
    const had = items.find(item => item.key === name.toLowerCase())
    if (had) {
      already.push(had.name)
    } else {
      added.push(name)
      nextId += 1
      items = [...items, { ...stored(nextId, name), seenOn }]
    }
  }
  items = items.toSorted((a, b) => a.name.localeCompare(b.name))
  return json({ items, scope: 'me', added, already }, 201)
}

function answer(url: string, init?: RequestInit) {
  if (url === '/api/household') return json(householdState())
  if (url === '/api/pantry/receipt') return readAnswer()
  if (url === '/api/pantry/items') {
    if (addRefused) return json({}, addRefused)
    const sent = body(init)
    return add(sent.names, sent.seenOn)
  }
  return json({ items, scope: 'me' })
}

// What was sent to `url`, each time
const sentTo = (url: string) =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([to]) => to === url)
    .map(([, init]) => init)

const photo = (name: string) =>
  new File(['photo'], `${name}.jpg`, { type: 'image/jpeg' })

const panel = () => screen.getByRole('dialog', { name: 'Add from a receipt' })

const receiptButton = () =>
  screen.getByRole('button', { name: 'Add from a receipt' })

// Opens the panel, chooses a photo of a receipt and reads it
async function readReceipt(user: UserEvent) {
  await user.click(
    await screen.findByRole('button', { name: 'Add from a receipt' }),
  )
  await user.upload(
    within(panel()).getByLabelText('Choose photos of the receipt'),
    photo('receipt'),
  )
  await user.click(
    within(panel()).getByRole('button', { name: 'Read receipt' }),
  )
}

beforeEach(() => {
  resetHouseholdState()
  forgetPlanScope()
  jest.mocked(useSession).mockReturnValue({ status: 'authenticated' } as never)
  jest.mocked(shrinkPhoto).mockResolvedValue({
    type: 'image/jpeg',
    data: '/9j/receipt',
    preview: 'data:image/jpeg;base64,/9j/receipt',
  })
  items = [stored(1, 'Cumin'), stored(2, 'Olive oil'), stored(3, 'Rice')]
  nextId = 100
  readAnswer = () => json(READ)
  addRefused = undefined
  globalThis.fetch = jest.fn(answer) as never
})

describe('adding to the pantry from a receipt', () => {
  it('reads the photo, lists what was found unticked, and adds what’s ticked, saying so on the page', async () => {
    const user = userEvent.setup()
    render(<PantryPage />)

    await readReceipt(user)

    expect(
      sentTo('/api/pantry/receipt').map(init => [init?.method, body(init)]),
    ).toEqual([
      ['POST', { photos: [{ type: 'image/jpeg', data: '/9j/receipt' }] }],
    ])
    expect(
      await within(panel()).findByText(
        'Found 3 things. Tick what you’ll still have after this week’s meals.',
      ),
    ).toHaveFocus()
    for (const name of ['Whole milk', 'Oats', 'Olive oil']) {
      expect(within(panel()).getByRole('checkbox', { name })).not.toBeChecked()
    }
    expect(
      within(panel()).getByRole('checkbox', { name: 'Oats' }),
    ).toHaveAccessibleDescription(
      'Not sure what this is. Tick it if it’s right.',
    )
    expect(
      within(panel()).getByRole('button', { name: 'Add to pantry' }),
    ).toBeDisabled()

    await user.click(within(panel()).getByRole('button', { name: 'Tick all' }))
    await user.click(
      within(panel()).getByRole('checkbox', { name: 'Whole milk' }),
    )
    await user.click(
      within(panel()).getByRole('button', { name: 'Add 2 to pantry' }),
    )

    expect(
      await screen.findByText(
        'Added oats to your pantry. Olive oil was already there.',
      ),
    ).toBeVisible()
    expect(sentTo('/api/pantry/items').map(init => body(init))).toEqual([
      { names: ['Oats', 'Olive oil'], seenOn: TODAY },
    ])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Used up: Oats' })).toBeVisible()
    expect(receiptButton()).toHaveFocus()
  })

  it('says why a receipt couldn’t be read, keeping the photo, and Type them in goes to the add field', async () => {
    readAnswer = () => json({ error: 'AI_LIMIT', message: LIMIT }, 429)
    const user = userEvent.setup()
    render(<PantryPage />)

    await readReceipt(user)

    expect(await within(panel()).findByRole('alert')).toHaveTextContent(LIMIT)
    expect(
      within(panel()).getByRole('img', { name: 'Photo 1' }),
    ).toBeInTheDocument()
    expect(
      within(panel()).getByRole('button', { name: 'Type them in' }),
    ).toBeVisible()

    // Only a failed read offers it, not what's said of the photos since
    await user.upload(
      within(panel()).getByLabelText('Choose photos of the receipt'),
      ['1', '2', '3', '4'].map(name => photo(name)),
    )
    expect(within(panel()).getByRole('alert')).not.toHaveTextContent(LIMIT)
    expect(
      within(panel()).queryByRole('button', { name: 'Type them in' }),
    ).not.toBeInTheDocument()

    await user.click(
      within(panel()).getByRole('button', { name: 'Read receipt' }),
    )
    expect(await within(panel()).findByRole('alert')).toHaveTextContent(LIMIT)
    await user.click(
      within(panel()).getByRole('button', { name: 'Type them in' }),
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'Add what you have' }),
    ).toHaveFocus()
  })

  it('says why what’s ticked couldn’t be added in the panel, which keeps the ticks', async () => {
    addRefused = 500
    const user = userEvent.setup()
    render(<PantryPage />)

    await readReceipt(user)
    await user.click(
      await within(panel()).findByRole('checkbox', { name: 'Oats' }),
    )
    await user.click(
      within(panel()).getByRole('button', { name: 'Add 1 to pantry' }),
    )

    const alert = await within(panel()).findByRole('alert')
    expect(alert).toHaveTextContent('That couldn’t be saved. Try again.')
    // Beside Add, in sight wherever the list is scrolled
    expect(
      within(panel()).getByRole('button', { name: 'Add 1 to pantry' })
        .parentElement,
    ).toContainElement(alert)
    expect(
      within(panel()).getByRole('checkbox', { name: 'Oats' }),
    ).toBeChecked()
    expect(
      within(panel()).queryByRole('button', { name: 'Type them in' }),
    ).not.toBeInTheDocument()

    // Said in the panel only, so nothing's left on the page once it's closed
    await user.click(within(panel()).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('throws the photos and a read on its way away once the panel’s closed', async () => {
    let answerRead: VoidFunction | undefined
    readAnswer = () =>
      new Promise(resolve => {
        answerRead = () => resolve(json(READ))
      })
    const user = userEvent.setup()
    render(<PantryPage />)

    await readReceipt(user)

    expect(
      within(panel()).getByRole('button', { name: 'Reading receipt…' }),
    ).toBeDisabled()
    // Said to screen readers too
    expect(within(panel()).getByRole('status')).toHaveTextContent(
      'Reading the receipt. This can take up to a minute.',
    )

    await user.click(within(panel()).getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(receiptButton()).toHaveFocus()
    expect(sentTo('/api/pantry/receipt')[0]?.signal?.aborted).toBe(true)

    await user.click(receiptButton())
    await act(async () => answerRead?.())

    // Back at the start
    expect(panel()).toHaveAccessibleDescription(
      'Take a photo of your receipt, flat and in good light, without flash. A long one can take up to 4 photos, top to bottom.',
    )
    expect(within(panel()).queryByRole('img')).not.toBeInTheDocument()
    expect(within(panel()).queryByRole('checkbox')).not.toBeInTheDocument()
    expect(
      within(panel()).getByRole('button', { name: 'Choose photos' }),
    ).toBeEnabled()
  })
})
