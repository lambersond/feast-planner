import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SwapIdeasPanel } from '../swap-ideas-panel'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import type { IdeaLine } from '../types'
import type { SwapIdea, SwapIdeas, YourSwapsView } from '@/schemas/types'

const refresh = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
}))

const CHILI = 3
const IDEAS_URL = `/api/recipe/${CHILI}/swap-ideas`
const SWAPS_URL = `/api/recipe/${CHILI}/swaps`

// The chili's lines, as the page gives them to the panel
const LINES: IdeaLine[] = [
  { label: '1 lb ground beef', name: 'ground beef' },
  { label: '1 cup sour cream', name: 'sour cream' },
  { label: '2 cups chicken broth', name: 'chicken broth' },
]
// Each asked about by name, so no answer comes for lines it doesn't have
const NAMES = ['ground beef', 'sour cream', 'chicken broth']

// What the chili needs, with the kitchen's swap for the sour cream
const VIEW: YourSwapsView = {
  household: false,
  needs: [
    { match: 'ground beef', name: 'Ground beef' },
    { match: 'sour cream', name: 'Sour cream', use: 'Light sour cream' },
    { match: 'chicken broth', name: 'Chicken broth' },
  ],
  byLine: [[], [{ use: 'Light sour cream' }], []],
  gone: [],
}

const TURKEY: SwapIdea = {
  line: 0,
  use: 'Ground turkey',
  reason: 'less-saturated-fat',
  how: 'same-amount',
  insteadOf: 'ground beef',
}
const YOGURT: SwapIdea = {
  line: 1,
  use: 'Plain Greek yogurt',
  reason: 'less-saturated-fat',
  how: 'same-amount',
  insteadOf: 'sour cream',
}
const BROTH: SwapIdea = {
  line: 2,
  use: 'Low-sodium chicken broth',
  reason: 'less-salt',
  how: 'same-amount',
  countsAs: 'chicken broth',
}
const LENTILS: SwapIdea = {
  line: 0,
  use: 'Lentils',
  how: 'same-amount',
  insteadOf: 'ground beef',
}

// An answer as fetch gives it
const reply = (body: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body),
})
const json = (body: unknown, status = 200) =>
  Promise.resolve(reply(body, status))

// An answer that waits until it's given, to see what shows meanwhile
function heldAnswer() {
  let give: ((answer: ReturnType<typeof reply>) => void) | undefined
  const answer = new Promise<ReturnType<typeof reply>>(resolve => {
    give = resolve
  })
  return {
    answered: () => answer,
    give: (body: unknown, status?: number) =>
      act(async () => give?.(reply(body, status))),
  }
}

const ideasOf = (ideas: SwapIdea[]): SwapIdeas => ({ ideas, cut: false })

// AI's answers, by goal: healthier ideas, and other options
const ANSWERS = (goal: string) =>
  json(ideasOf(goal === 'healthier' ? [TURKEY, YOGURT, BROTH] : [LENTILS]))

function mockApi({
  answered = ANSWERS,
  saved = () => json(undefined, 204),
}: {
  answered?: (goal: string) => ReturnType<typeof json>
  saved?: () => ReturnType<typeof json>
} = {}) {
  globalThis.fetch = jest.fn((url: string, init?: RequestInit) => {
    if (url === IDEAS_URL) return answered(JSON.parse(String(init?.body)).goal)
    if (url === SWAPS_URL) return saved()
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
}

function renderPanel(view = VIEW, api: Parameters<typeof mockApi>[0] = {}) {
  mockApi(api)
  render(
    <SwapIdeasPanel
      recipeId={CHILI}
      lines={LINES}
      lineCount={LINES.length}
      yourSwaps={view}
      level={2}
    />,
  )
  return within(screen.getByRole('region', { name: 'Swap ideas' }))
}

// What each request to a URL sent
const sentTo = (url: string) =>
  jest
    .mocked(fetch)
    .mock.calls.filter(([to]) => to === url)
    .map(([, init]) => JSON.parse(String(init?.body)))

// An idea in the list, by its first line
const ideaItem = (
  panel: ReturnType<typeof renderPanel>,
  name: string | RegExp,
) => within(panel.getByText(name).closest('li') as HTMLElement)

afterEach(() => {
  jest.restoreAllMocks()
})

describe('swap ideas on a recipe’s page', () => {
  it('lists Healthier ideas for the whole recipe with the AI line after them, and Keep keeps one with the kitchen’s other swaps, reloads the page and puts focus on it', async () => {
    const panel = renderPanel()

    await userEvent.click(panel.getByRole('button', { name: 'Healthier' }))

    expect(sentTo(IDEAS_URL)).toEqual([{ goal: 'healthier', names: NAMES }])
    expect(
      panel.getByRole('button', { name: 'Healthier', pressed: true }),
    ).toHaveFocus()
    expect(panel.getByText('3 swap ideas')).toHaveAttribute(
      'aria-live',
      'polite',
    )
    const list = panel.getByRole('list')
    expect(
      within(list)
        .getAllByRole('listitem')
        .map(item => item.firstChild?.textContent),
    ).toEqual([
      'Ground turkey for ground beef',
      'Plain Greek yogurt for sour cream',
      'Low-sodium chicken broth for chicken broth',
    ])
    expect(
      ideaItem(panel, 'Ground turkey for ground beef').getByText(
        'Less saturated fat · Use the same amount.',
      ),
    ).toBeInTheDocument()
    const note = panel.getByText(
      'These ideas come from AI and can be wrong. Check labels if anyone you cook for has an allergy.',
    )
    expect(list.compareDocumentPosition(note)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )

    await userEvent.click(
      panel.getByRole('button', {
        name: 'Keep ground turkey as your swap for ground beef',
      }),
    )

    expect(sentTo(SWAPS_URL)).toEqual([
      {
        swaps: [
          { insteadOf: 'ground beef', use: 'Ground turkey' },
          { insteadOf: 'sour cream', use: 'Light sour cream' },
        ],
      },
    ])
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(panel.getByText('Kept as your swap')).toHaveFocus()
  })

  it('shows an answer it has again with no request, takes it away when For changes, and asks about the line chosen, showing nothing of an answer that comes after For changes again', async () => {
    const held = heldAnswer()
    const panel = renderPanel(VIEW, {
      // Answered at once but for the last ask
      answered: goal =>
        jest.mocked(fetch).mock.calls.length > 2
          ? held.answered()
          : ANSWERS(goal),
    })
    const healthier = panel.getByRole('button', { name: 'Healthier' })
    const other = panel.getByRole('button', { name: 'Other options' })

    await userEvent.click(healthier)
    await userEvent.click(other)
    expect(panel.getByText('Lentils for ground beef')).toBeInTheDocument()
    expect(panel.getByText('Use the same amount.')).toBeInTheDocument()
    await userEvent.click(healthier)

    expect(sentTo(IDEAS_URL)).toEqual([
      { goal: 'healthier', names: NAMES },
      { goal: 'other', names: NAMES },
    ])
    expect(healthier).toHaveAttribute('aria-pressed', 'true')
    expect(other).toHaveAttribute('aria-pressed', 'false')
    expect(panel.getAllByRole('listitem')).toHaveLength(3)

    await userEvent.selectOptions(
      panel.getByRole('combobox', { name: 'For' }),
      '2 cups chicken broth',
    )

    expect(panel.queryByRole('list')).not.toBeInTheDocument()
    expect(healthier).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(other)
    expect(sentTo(IDEAS_URL).at(-1)).toEqual({
      goal: 'other',
      line: 2,
      names: ['chicken broth'],
    })

    await userEvent.selectOptions(
      panel.getByRole('combobox', { name: 'For' }),
      'The whole recipe',
    )
    expect(other).toBeEnabled()
    await held.give(ideasOf([LENTILS]))

    expect(panel.queryByRole('list')).not.toBeInTheDocument()
    expect(other).toHaveAttribute('aria-pressed', 'false')
  })

  it('waits while it asks, then says why there are no ideas as an alert, in the API’s words, with focus back on the button', async () => {
    const limit =
      'Swap ideas are limited to 30 a day for each person, and you’ve reached that today. Try again tomorrow.'
    const held = heldAnswer()
    const panel = renderPanel(VIEW, { answered: held.answered })
    const healthier = panel.getByRole('button', { name: 'Healthier' })

    await userEvent.click(healthier)

    expect(panel.getByText('Finding swap ideas…')).toHaveAttribute(
      'aria-live',
      'polite',
    )
    expect(healthier).toHaveAttribute('aria-busy', 'true')
    expect(panel.getByRole('button', { name: 'Other options' })).toBeDisabled()
    await held.give({ error: 'AI_LIMIT', message: limit }, 429)

    expect(panel.getByRole('alert')).toHaveTextContent(limit)
    expect(panel.queryByRole('list')).not.toBeInTheDocument()
    expect(healthier).toHaveFocus()
  })

  it('can’t ask or keep offline, saying why', async () => {
    const panel = renderPanel()
    await userEvent.click(panel.getByRole('button', { name: 'Healthier' }))

    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    act(() => {
      globalThis.dispatchEvent(new Event('offline'))
    })

    for (const name of [
      'Healthier',
      'Other options',
      'Keep ground turkey as your swap for ground beef',
    ]) {
      const button = panel.getByRole('button', { name })
      expect(button).toBeDisabled()
      expect(button).toHaveAttribute('title', OFFLINE_MESSAGE)
    }
  })

  it('says the pantry counts a lighter version already, without Keep, and names the swap kept beside Keep instead', async () => {
    const panel = renderPanel()

    await userEvent.click(panel.getByRole('button', { name: 'Healthier' }))

    const broth = ideaItem(panel, /^Low-sodium chicken broth/)
    expect(
      broth.getByText('Your pantry counts it as chicken broth already.'),
    ).toBeInTheDocument()
    expect(broth.queryByRole('button')).not.toBeInTheDocument()
    const yogurt = ideaItem(panel, /^Plain Greek yogurt/)
    expect(
      yogurt.getByText('Your swap now: Light sour cream'),
    ).toBeInTheDocument()
    expect(
      yogurt.getByRole('button', {
        name: 'Keep instead: Plain Greek yogurt as your swap for sour cream',
      }),
    ).toHaveTextContent('Keep instead')
  })

  it('says keeping removes swaps for what the recipe no longer has, asks nothing else while Keep saves, and shows why one wasn’t kept under it, with focus back on its Keep', async () => {
    const full =
      'You’ve kept 300 swaps, the most there can be. Remove some from other recipes to keep more.'
    const held = heldAnswer()
    const panel = renderPanel(
      { ...VIEW, gone: [{ name: 'Black beans', use: 'Pinto beans' }] },
      { saved: held.answered },
    )
    await userEvent.click(panel.getByRole('button', { name: 'Healthier' }))

    expect(
      panel.getByText(
        'Keeping one also removes your swaps that aren’t in this recipe now: Pinto beans for black beans.',
      ),
    ).toBeInTheDocument()
    const keep = panel.getByRole('button', {
      name: 'Keep ground turkey as your swap for ground beef',
    })
    await userEvent.click(keep)

    // So why it fails can't show under another answer's idea
    expect(panel.getByRole('button', { name: 'Other options' })).toBeDisabled()
    expect(panel.getByRole('combobox', { name: 'For' })).toBeDisabled()
    await held.give({ error: 'FULL', message: full }, 422)

    expect(
      ideaItem(panel, /^Ground turkey/).getByRole('alert'),
    ).toHaveTextContent(full)
    expect(keep).toHaveFocus()
    expect(refresh).not.toHaveBeenCalled()

    // Shown again, the answer has nothing tried on it
    await userEvent.click(panel.getByRole('button', { name: 'Other options' }))
    await userEvent.click(panel.getByRole('button', { name: 'Healthier' }))
    expect(
      panel.getByRole('button', {
        name: 'Keep ground turkey as your swap for ground beef',
      }),
    ).toBeInTheDocument()
    expect(panel.queryByRole('alert')).not.toBeInTheDocument()
  })
})
