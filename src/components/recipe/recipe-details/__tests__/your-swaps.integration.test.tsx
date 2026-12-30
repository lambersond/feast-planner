import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { YourSwaps } from '../your-swaps'
import { RecipesProvider } from '@/components/providers/recipes-provider'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import { useLoadRecipes } from '@/hooks/use-recipes'
import type { YourSwapsProps } from '../types'
import type { YourSwapsView } from '@/schemas/types'

const refresh = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
}))

const CHILI = 3
const SWAPS_URL = `/api/recipe/${CHILI}/swaps`

// What the chili needs, with nothing kept for it
const NONE: YourSwapsView = {
  household: false,
  needs: [
    { match: 'ground beef', name: 'Ground beef' },
    { match: 'onion', name: 'Onion' },
  ],
  byLine: [[], []],
  gone: [],
}

// The same with the household's swap for the beef, and one for beans the
// chili no longer has
const KEPT: YourSwapsView = {
  household: true,
  needs: [
    { match: 'ground beef', name: 'Ground beef', use: 'Ground turkey' },
    { match: 'onion', name: 'Onion' },
  ],
  byLine: [[{ use: 'Ground turkey' }], []],
  gone: [{ name: 'Black beans', use: 'Pinto beans' }],
}

// Swaps kept for a recipe that now needs nothing
const ALL_GONE: YourSwapsView = {
  household: false,
  needs: [],
  byLine: [],
  gone: [{ name: 'Onion', use: 'Shallot' }],
}

// An answer as fetch gives it
const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

const KEPT_THEM = () => json(undefined, 204)

// The library, which has the chili unless `inLibrary` is false, and what
// saving the swaps answers
function mockApi({
  inLibrary = true,
  saved = KEPT_THEM,
}: { inLibrary?: boolean; saved?: typeof KEPT_THEM } = {}) {
  globalThis.fetch = jest.fn((url: string) => {
    if (url === '/api/user') {
      return json({ recipes: inLibrary ? [{ id: CHILI, title: 'Chili' }] : [] })
    }
    if (url === SWAPS_URL) return saved()
    return Promise.reject(new Error(`Unexpected fetch: ${url}`))
  }) as never
}

// The panel on a recipe's page, which loads the library
function Page(props: Readonly<YourSwapsProps>) {
  useLoadRecipes(true)
  return <YourSwaps {...props} />
}

async function renderPanel(
  view: YourSwapsView,
  {
    editable = false,
    ...api
  }: Parameters<typeof mockApi>[0] & {
    editable?: boolean
  } = {},
) {
  mockApi(api)
  render(
    <RecipesProvider>
      <Page recipeId={CHILI} view={view} editable={editable} level={2} />
    </RecipesProvider>,
  )
  const panel = screen.getByRole('region', { name: 'Your swaps' })
  // Once the library has loaded
  await within(panel).findByText(/your pantry/i)
  return within(panel)
}

// The swaps the last save sent
const sent = () => {
  const call = jest.mocked(fetch).mock.calls.find(([url]) => url === SWAPS_URL)
  return JSON.parse(String(call?.[1]?.body))
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('your swaps', () => {
  it('keeps the swaps typed with one Save, reloads the page and puts focus on the heading', async () => {
    const panel = await renderPanel(NONE)

    await userEvent.click(panel.getByRole('button', { name: 'Add your swaps' }))
    const beef = panel.getByRole('textbox', { name: 'Ground beef' })
    expect(beef).toHaveFocus()
    expect(beef).toHaveAccessibleDescription(
      'Write what you use instead, just the food, like “ground turkey”. Leave a box empty for none.',
    )
    await userEvent.type(beef, 'ground turkey')
    await userEvent.click(panel.getByRole('button', { name: 'Save' }))

    expect(sent()).toEqual({
      swaps: [{ insteadOf: 'ground beef', use: 'ground turkey' }],
    })
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(panel.getByRole('heading', { name: 'Your swaps' })).toHaveFocus()
    expect(panel.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('opens with what’s kept, saying which kept are gone, and removes them all when every box is emptied', async () => {
    const panel = await renderPanel(KEPT)

    await userEvent.click(
      panel.getByRole('button', { name: 'Change your swaps' }),
    )
    const beef = panel.getByRole('textbox', { name: 'Ground beef' })
    expect(beef).toHaveValue('Ground turkey')
    expect(panel.getByText(/Saving removes it\.$/)).toBeInTheDocument()
    await userEvent.clear(beef)
    await userEvent.click(panel.getByRole('button', { name: 'Save' }))

    expect(sent()).toEqual({ swaps: [] })
  })

  it('removes those kept for a recipe that now needs nothing, with focus on Save', async () => {
    const panel = await renderPanel(ALL_GONE)

    await userEvent.click(
      panel.getByRole('button', { name: 'Change your swaps' }),
    )
    expect(panel.queryByRole('textbox')).not.toBeInTheDocument()
    const save = panel.getByRole('button', { name: 'Save' })
    expect(save).toHaveFocus()
    await userEvent.click(save)

    expect(sent()).toEqual({ swaps: [] })
  })

  it('shows what’s wrong with one box under it, with focus on it, and anything else as an alert, with focus on Save', async () => {
    const answers = [
      json(
        {
          error: 'NOT_A_FOOD',
          message: 'Write a food, like “ground turkey”.',
          insteadOf: 'onion',
        },
        422,
      ),
      json(
        {
          error: 'FULL',
          message:
            'You’ve kept 300 swaps, the most there can be. Remove some from other recipes to keep more.',
        },
        422,
      ),
    ]
    const panel = await renderPanel(NONE, {
      saved: () => answers.shift() ?? KEPT_THEM(),
    })
    await userEvent.click(panel.getByRole('button', { name: 'Add your swaps' }))
    const onion = panel.getByRole('textbox', { name: 'Onion' })
    await userEvent.type(onion, 'Fresh')

    await userEvent.click(panel.getByRole('button', { name: 'Save' }))

    expect(onion).toHaveFocus()
    expect(onion).toBeInvalid()
    expect(onion).toHaveAccessibleDescription(
      /Leave a box empty for none\. Write a food, like “ground turkey”\.$/,
    )
    expect(panel.queryByRole('alert')).not.toBeInTheDocument()

    // Saved from the box, which waits while it's saving
    await userEvent.type(onion, '{Enter}')

    expect(panel.getByRole('button', { name: 'Save' })).toHaveFocus()
    expect(panel.getByRole('alert')).toHaveTextContent(
      'You’ve kept 300 swaps, the most there can be. Remove some from other recipes to keep more.',
    )
    expect(onion).toBeValid()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('can’t be changed offline, saying why, and Cancel leaves focus on the heading', async () => {
    const panel = await renderPanel(NONE)
    await userEvent.click(panel.getByRole('button', { name: 'Add your swaps' }))

    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    act(() => {
      globalThis.dispatchEvent(new Event('offline'))
    })

    const save = panel.getByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()
    expect(save).toHaveAttribute('title', OFFLINE_MESSAGE)
    await userEvent.click(panel.getByRole('button', { name: 'Cancel' }))
    const add = panel.getByRole('button', { name: 'Add your swaps' })
    expect(add).toBeDisabled()
    expect(add).toHaveAttribute('title', OFFLINE_MESSAGE)
    expect(panel.getByRole('heading', { name: 'Your swaps' })).toHaveFocus()
  })

  it.each([
    [
      'whose they are, that the pantry counts them, and what’s gone',
      KEPT,
      {},
      [
        'Only your household sees these.',
        'When your pantry has a swap, it counts as having the ingredient.',
        // Its words are the utils' (utils.test.ts)
        /isn’t in this recipe now\.$/,
      ],
    ],
    [
      'that the pantry doesn’t count them on a recipe outside the library, and how editors offer swaps',
      NONE,
      { inLibrary: false, editable: true },
      [
        'Keep what you use in place of an ingredient. Only you see them.',
        'Your pantry doesn’t count swaps on recipes that aren’t yours.',
        'To offer a swap to everyone who sees this recipe, edit it and choose Add a swap on the ingredient.',
      ],
    ],
  ])('says %s', async (_case, view, options, said) => {
    const panel = await renderPanel(view, options)

    for (const words of said) {
      expect(panel.getByText(words)).toBeInTheDocument()
    }
  })
})
