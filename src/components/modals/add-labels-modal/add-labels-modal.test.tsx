import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AddLabelsModal } from './add-labels-modal'
import { useModals } from '@/hooks/use-modals'
import type { AddLabelsCounts } from '@/schemas/types'

jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

// The library's labels, A to Z
const LABELS = ['dinner', 'quick', 'quinoa', 'soup']
const RECIPES = [1, 2, 3, 4, 5, 6, 7, 8]

const closeModal = jest.fn()
const onAdded = jest.fn()

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// Five recipes get them, two have them, one can't take them all
const COUNTED: AddLabelsCounts = {
  changed: 5,
  unchanged: 2,
  full: 1,
  noRoom: 0,
  kept: 0,
}

type Answer = { status?: number; body: AddLabelsCounts | { message: string } }

const COUNTS_ANSWER: Answer = { body: COUNTED }

// The API: each dry run gives `preview`, and adding them `added`
function api(preview = COUNTS_ANSWER, added = preview) {
  globalThis.fetch = jest.fn((_url: string, init?: RequestInit) => {
    const { body, status } = init?.method === 'POST' ? added : preview
    return json(body, status)
  }) as never
}

const sent = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url, init]) =>
      init?.method === 'POST'
        ? ['POST', JSON.parse(init.body as string)]
        : ['GET', url],
    )

function renderModal() {
  render(
    <AddLabelsModal recipeIds={RECIPES} labels={LABELS} onAdded={onAdded} />,
  )
  return within(screen.getByRole('dialog', { name: 'Add labels' }))
}

type Dialog = ReturnType<typeof renderModal>

const field = (dialog: Dialog) =>
  dialog.getByRole('combobox', { name: 'Labels' })
const chips = (dialog: Dialog) =>
  dialog
    .queryAllByRole('listitem')
    .map(item => item.textContent)
    .filter(Boolean)
const click = (dialog: Dialog, name: string) =>
  userEvent.click(dialog.getByRole('button', { name }))

beforeEach(() => {
  jest.mocked(useModals).mockReturnValue({ openModal: jest.fn(), closeModal })
})

describe('components/modals/add-labels-modal', () => {
  it('adds labels from the library and new ones, as chips, once it’s summed up', async () => {
    api()
    const dialog = renderModal()

    expect(
      dialog.getByRole('heading', { name: 'Labels to add' }),
    ).toBeInTheDocument()
    expect(
      dialog.getByText('To 8 recipes, after the labels each has.'),
    ).toBeInTheDocument()
    expect(field(dialog)).toHaveFocus()

    // The library's labels are suggested as they're typed
    await userEvent.type(field(dialog), 'qu')
    const suggested = screen.getByRole('listbox', { name: 'Suggested labels' })
    expect(
      within(suggested)
        .getAllByRole('option')
        .map(option => option.textContent),
    ).toEqual(['quick', 'quinoa'])
    await userEvent.click(
      within(suggested).getByRole('option', { name: 'quick' }),
    )
    await userEvent.type(field(dialog), ' Weeknight {Enter}')
    expect(chips(dialog)).toEqual(['quick', 'weeknight'])

    await click(dialog, 'Next')

    const heading = dialog.getByRole('heading', { name: 'Confirm the change' })
    expect(heading).toHaveFocus()
    expect(
      await dialog.findByText('Add “quick” and “weeknight” to 5 recipes.'),
    ).toBeInTheDocument()
    expect(dialog.getByText('2 recipes already have them.')).toBeInTheDocument()
    expect(
      dialog.getByText(
        '1 recipe would go over 20 labels, so not all will be added to it.',
      ),
    ).toBeInTheDocument()

    await click(dialog, 'Add labels')

    const change = { recipeIds: RECIPES, add: ['quick', 'weeknight'] }
    expect(sent()).toEqual([
      [
        'GET',
        `/api/recipe/tags/add?${RECIPES.map(id => `id=${id}`).join('&')}&add=quick&add=weeknight`,
      ],
      ['POST', change],
    ])
    expect(onAdded).toHaveBeenCalledWith(change, COUNTED)
    expect(closeModal).toHaveBeenCalledWith('AddLabelsModal')
  })

  it('adds what was typed without Enter as it goes on', async () => {
    api()
    const dialog = renderModal()

    await userEvent.type(field(dialog), 'Brunch')
    await click(dialog, 'Next')

    expect(
      await dialog.findByText('Add “brunch” to 5 recipes.'),
    ).toBeInTheDocument()
    expect(sent()).toEqual([['GET', expect.stringMatching(/&add=brunch$/)]])
  })

  it('says to enter a label before going on', async () => {
    api()
    const dialog = renderModal()

    await click(dialog, 'Next')

    expect(field(dialog)).toHaveAccessibleDescription('Enter the labels to add')
    expect(field(dialog)).toHaveFocus()
    expect(globalThis.fetch).not.toHaveBeenCalled()

    await userEvent.type(field(dialog), 'quick{Enter}')
    expect(field(dialog)).toHaveAccessibleDescription(
      'Press Enter after each one.',
    )
  })

  // The suggestions open as it does, over what's below the field
  it('leaves room under the field for its suggestions, clear of the buttons', () => {
    api()
    const dialog = renderModal()

    expect(field(dialog).closest('.pb-44')).toContainElement(
      dialog.getByRole('listbox', { name: 'Suggested labels' }),
    )
  })

  it('goes back keeping the labels, and cancels without adding anything', async () => {
    api()
    const dialog = renderModal()
    await userEvent.type(field(dialog), 'quick{Enter}')
    await click(dialog, 'Next')
    await dialog.findByText('Add “quick” to 5 recipes.')

    await click(dialog, 'Back')
    expect(chips(dialog)).toEqual(['quick'])
    expect(field(dialog)).toHaveFocus()

    await click(dialog, 'Cancel')
    expect(closeModal).toHaveBeenCalledWith('AddLabelsModal')
    expect(sent().map(([method]) => method)).toEqual(['GET'])
    expect(onAdded).not.toHaveBeenCalled()
  })

  it('has nothing to confirm when no recipe would change', async () => {
    api({
      body: { changed: 0, unchanged: 6, full: 2, noRoom: 2, kept: 0 },
    })
    const dialog = renderModal()
    await userEvent.type(field(dialog), 'quick{Enter}')

    await click(dialog, 'Next')

    expect(
      await dialog.findByText('No recipes will change.'),
    ).toBeInTheDocument()
    expect(dialog.getByText('6 recipes already have it.')).toBeInTheDocument()
    expect(
      dialog.getByText(
        '2 recipes have 20 labels, so nothing will be added to them.',
      ),
    ).toBeInTheDocument()
    expect(
      dialog.queryByRole('button', { name: 'Add labels' }),
    ).not.toBeInTheDocument()
  })

  it('can’t be closed while they’re being added, so it’s there to say if they couldn’t be', async () => {
    let answer: ((response: unknown) => void) | undefined
    globalThis.fetch = jest.fn((_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? new Promise(resolve => {
            answer = resolve
          })
        : json(COUNTED),
    ) as never
    const dialog = renderModal()
    await userEvent.type(field(dialog), 'quick{Enter}')
    await click(dialog, 'Next')
    await dialog.findByText('Add “quick” to 5 recipes.')
    await click(dialog, 'Add labels')

    await userEvent.keyboard('{Escape}')
    await click(dialog, 'Close')
    expect(closeModal).not.toHaveBeenCalled()

    await act(async () =>
      answer?.(json({ message: 'Something went wrong.' }, 500)),
    )
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Something went wrong.',
    )
  })

  it('stays open on a stray click beside it, keeping the labels entered', async () => {
    api()
    const dialog = renderModal()
    await userEvent.type(field(dialog), 'quick{Enter}')

    await userEvent.click(screen.getByTestId('modal__backdrop'))

    expect(closeModal).not.toHaveBeenCalled()
    expect(chips(dialog)).toEqual(['quick'])
  })

  it('stays open and says why when the labels couldn’t be added', async () => {
    api(
      { body: COUNTED },
      { status: 500, body: { message: 'Something went wrong.' } },
    )
    const dialog = renderModal()
    await userEvent.type(field(dialog), 'quick{Enter}')
    await click(dialog, 'Next')

    await click(dialog, 'Add labels')

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Something went wrong.',
    )
    expect(onAdded).not.toHaveBeenCalled()
    expect(closeModal).not.toHaveBeenCalled()
    expect(dialog.getByRole('button', { name: 'Add labels' })).toBeEnabled()
  })
})
