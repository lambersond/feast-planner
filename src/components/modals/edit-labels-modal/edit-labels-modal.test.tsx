import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EditLabelsModal } from './edit-labels-modal'
import { useModals } from '@/hooks/use-modals'
import type { RelabelCounts } from '@/schemas/types'

jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

// As the library counts them, the most used first
const LABELS = [
  { tag: 'quick', count: 5 },
  { tag: 'main dish', count: 4 },
  { tag: 'main-dish', count: 2 },
  { tag: 'mains', count: 1 },
]

const closeModal = jest.fn()
const onChanged = jest.fn()

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

type Answer = { status?: number; body: RelabelCounts | { message: string } }

// Three recipes change, and none keeps its labels
const COUNTED: Answer = { body: { changed: 3, kept: 0 } }

// The API: each dry run gives the next of `previews`, and the change `changed`
function api(previews: Answer[] = [COUNTED], changed: Answer = COUNTED) {
  const left = [...previews]
  // The last answer is given again for any dry run after
  const nextPreview = () =>
    (left.length > 1 ? left.shift() : left[0]) ?? COUNTED
  globalThis.fetch = jest.fn((_url: string, init?: RequestInit) => {
    const { body, status } = init?.method === 'PATCH' ? changed : nextPreview()
    return json(body, status)
  }) as never
}

const sent = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url, init]) =>
      init?.method === 'PATCH'
        ? ['PATCH', JSON.parse(init.body as string)]
        : ['GET', url],
    )

function renderModal(labels = LABELS) {
  render(<EditLabelsModal labels={labels} onChanged={onChanged} />)
  return within(screen.getByRole('dialog', { name: 'Edit labels' }))
}

type Dialog = ReturnType<typeof renderModal>

const click = (dialog: Dialog, name: string) =>
  userEvent.click(dialog.getByRole('button', { name }))
const tick = (dialog: Dialog, name: string) =>
  userEvent.click(
    dialog.getByRole('checkbox', {
      name: label => label.startsWith(`${name},`),
    }),
  )
// The labels listed to tick, by name
const shownLabels = (dialog: Dialog) =>
  dialog
    .getAllByRole('checkbox')
    .map(box => box.getAttribute('aria-label')?.split(',', 1)[0])
const changeTo = (dialog: Dialog) =>
  dialog.getByRole('combobox', { name: 'Label to change them to' })

// Ticks the labels, goes on, and asks to change them to `to`, or to remove
// them without one
async function choose(dialog: Dialog, labels: string[], to?: string) {
  for (const label of labels) await tick(dialog, label)
  await click(dialog, 'Next')
  await (to === undefined
    ? userEvent.click(
        dialog.getByRole('radio', { name: 'Remove from recipes' }),
      )
    : userEvent.type(changeTo(dialog), to))
  await click(dialog, 'Next')
}

beforeEach(() => {
  jest.mocked(useModals).mockReturnValue({ openModal: jest.fn(), closeModal })
})

describe('components/modals/edit-labels-modal', () => {
  it('lists every label A to Z with how many recipes have it, and goes on once one’s ticked', async () => {
    api()
    const dialog = renderModal()

    expect(
      dialog.getByRole('heading', { name: 'Pick labels' }),
    ).toBeInTheDocument()
    const boxes = dialog.getAllByRole('checkbox')
    expect(boxes.map(box => box.getAttribute('aria-label'))).toEqual([
      'main dish, 4 recipes',
      'main-dish, 2 recipes',
      'mains, 1 recipe',
      'quick, 5 recipes',
    ])
    expect(boxes[0]).toHaveFocus()
    // Few enough to see at once
    expect(dialog.queryByRole('searchbox')).not.toBeInTheDocument()

    await click(dialog, 'Next')
    expect(dialog.getByRole('alert')).toHaveTextContent(
      'Pick the labels to change',
    )

    await tick(dialog, 'quick')
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument()
    await click(dialog, 'Next')

    expect(
      dialog.getByRole('heading', { name: 'What to do' }),
    ).toBeInTheDocument()
    expect(dialog.getByRole('group', { name: 'With “quick”' })).toBeVisible()
    expect(dialog.getByRole('radio', { name: 'Change to' })).toHaveFocus()
  })

  it('finds labels with a search when there are many, keeping those ticked in view', async () => {
    api()
    const many = [
      ...LABELS,
      ...Array.from({ length: 9 }, (_, index) => ({
        tag: `tag ${index}`,
        count: 1,
      })),
    ]
    const dialog = renderModal(many)
    const search = dialog.getByRole('searchbox', { name: 'Find a label' })
    expect(search).toHaveFocus()

    await userEvent.type(search, 'MAIN')
    expect(shownLabels(dialog)).toEqual(['main dish', 'main-dish', 'mains'])
    await tick(dialog, 'mains')

    // What's ticked stays in view, even once it's unticked
    await userEvent.clear(search)
    await userEvent.type(search, 'quick')
    expect(shownLabels(dialog)).toEqual(['mains', 'quick'])
    await tick(dialog, 'mains')
    expect(shownLabels(dialog)).toEqual(['mains', 'quick'])

    await userEvent.clear(search)
    await userEvent.type(search, 'zzz')
    expect(dialog.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(dialog.getByText('No labels match “zzz”')).toBeInTheDocument()

    // Escape clears the search, and leaves the dialog open
    await userEvent.keyboard('{Escape}')
    expect(dialog.getByRole('searchbox')).toHaveValue('')
    expect(dialog.getAllByRole('checkbox')).toHaveLength(13)
    expect(closeModal).not.toHaveBeenCalled()
  })

  it('changes the labels picked to another there is, once it’s summed up', async () => {
    api([{ body: { changed: 3, kept: 1 } }], { body: { changed: 2, kept: 1 } })
    const dialog = renderModal()

    await tick(dialog, 'mains')
    await tick(dialog, 'main-dish')
    await click(dialog, 'Next')
    // The others are suggested, not the ones picked
    expect(
      dialog
        .getAllByRole('option', { hidden: true })
        .map(option => option.getAttribute('value')),
    ).toEqual(['main dish', 'quick'])
    await userEvent.type(changeTo(dialog), 'main dish')
    await click(dialog, 'Next')

    expect(
      dialog.getByRole('heading', { name: 'Confirm the change' }),
    ).toHaveFocus()
    expect(
      await dialog.findByText(
        'Change “main-dish” and “mains” to “main dish” on 3 recipes.',
      ),
    ).toBeInTheDocument()
    expect(
      dialog.getByText('1 recipe saved from others keeps its labels.'),
    ).toBeInTheDocument()
    expect(onChanged).not.toHaveBeenCalled()

    await click(dialog, 'Change labels')

    expect(sent()).toEqual([
      ['GET', '/api/recipe/tags?from=main-dish&from=mains&to=main+dish'],
      ['PATCH', { from: ['main-dish', 'mains'], to: 'main dish' }],
    ])
    // What the change did, which can differ from the dry run
    expect(onChanged).toHaveBeenCalledWith(
      { from: ['main-dish', 'mains'], to: 'main dish' },
      { changed: 2, kept: 1 },
    )
    expect(closeModal).toHaveBeenCalledWith('EditLabelsModal')
  })

  it('changes them to a new label, as labels are kept', async () => {
    api()
    const dialog = renderModal()

    await choose(dialog, ['quick'], '  Weeknight ')

    expect(
      await dialog.findByText('Change “quick” to “weeknight” on 3 recipes.'),
    ).toBeInTheDocument()
    expect(dialog.queryByText(/keep/)).not.toBeInTheDocument()
    await click(dialog, 'Change labels')
    expect(sent().at(-1)).toEqual([
      'PATCH',
      { from: ['quick'], to: 'weeknight' },
    ])
  })

  it('removes the labels picked, with a button that warns', async () => {
    api([{ body: { changed: 5, kept: 3 } }], { body: { changed: 5, kept: 3 } })
    const dialog = renderModal()

    await choose(dialog, ['quick', 'mains'])

    expect(
      await dialog.findByText('Remove “mains” and “quick” from 5 recipes.'),
    ).toBeInTheDocument()
    expect(
      dialog.getByText('3 recipes saved from others keep their labels.'),
    ).toBeInTheDocument()
    expect(
      dialog.queryByRole('button', { name: 'Change labels' }),
    ).not.toBeInTheDocument()
    const remove = dialog.getByRole('button', { name: 'Remove labels' })
    expect(remove).toHaveClass('bg-danger/90')

    await userEvent.click(remove)

    expect(sent()).toEqual([
      ['GET', '/api/recipe/tags?from=mains&from=quick'],
      ['PATCH', { from: ['mains', 'quick'] }],
    ])
    expect(onChanged).toHaveBeenCalledWith(
      { from: ['mains', 'quick'] },
      { changed: 5, kept: 3 },
    )
  })

  it('says what’s wrong with the label to change them to', async () => {
    api()
    const dialog = renderModal()

    await choose(dialog, ['main-dish', 'quick'], '  ')
    expect(changeTo(dialog)).toHaveAccessibleDescription(
      'Enter the label to change them to',
    )
    // Heard as focus goes back to it from Next
    expect(changeTo(dialog)).toHaveFocus()

    await userEvent.type(changeTo(dialog), 'Main-Dish{Enter}')
    expect(changeTo(dialog)).toHaveAccessibleDescription(
      'Change them to a label that isn’t one of them',
    )
    expect(changeTo(dialog)).toHaveAttribute('aria-invalid', 'true')
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('goes back keeping what was chosen, and cancels without changing anything', async () => {
    api()
    const dialog = renderModal()
    await choose(dialog, ['quick'], 'fast')
    await dialog.findByText('Change “quick” to “fast” on 3 recipes.')

    await click(dialog, 'Back')
    expect(dialog.getByRole('radio', { name: 'Change to' })).toBeChecked()
    expect(changeTo(dialog)).toHaveValue('fast')

    await click(dialog, 'Back')
    expect(
      dialog.getByRole('checkbox', { name: 'quick, 5 recipes' }),
    ).toBeChecked()

    await click(dialog, 'Cancel')
    expect(closeModal).toHaveBeenCalledWith('EditLabelsModal')
    expect(sent().map(([method]) => method)).toEqual(['GET'])
    expect(onChanged).not.toHaveBeenCalled()
  })

  it('has nothing to confirm when no recipe the person can edit has them', async () => {
    api([{ body: { changed: 0, kept: 2 } }])
    const dialog = renderModal()

    await choose(dialog, ['mains'])

    expect(
      await dialog.findByText('No recipes you can edit have “mains”.'),
    ).toBeInTheDocument()
    expect(
      dialog.getByText('2 recipes saved from others keep their labels.'),
    ).toBeInTheDocument()
    expect(
      dialog.queryByRole('button', { name: 'Remove labels' }),
    ).not.toBeInTheDocument()
  })

  it('sums up the change last chosen when an earlier count answers late', async () => {
    let answer: VoidFunction | undefined
    api([{ body: { changed: 5, kept: 0 } }])
    jest.mocked(globalThis.fetch).mockImplementationOnce(
      () =>
        new Promise(resolve => {
          answer = () => resolve(json({ changed: 3, kept: 1 }) as never)
        }),
    )
    const dialog = renderModal()
    await choose(dialog, ['quick'], 'fast')
    await click(dialog, 'Back')
    await userEvent.click(
      dialog.getByRole('radio', { name: 'Remove from recipes' }),
    )
    await click(dialog, 'Next')
    await dialog.findByText('Remove “quick” from 5 recipes.')

    await act(async () => answer?.())

    expect(
      dialog.getByText('Remove “quick” from 5 recipes.'),
    ).toBeInTheDocument()
    expect(dialog.queryByText(/keeps its labels/)).not.toBeInTheDocument()
  })

  it('says when the recipes couldn’t be counted, and tries again', async () => {
    api([
      { status: 500, body: { message: 'Something went wrong.' } },
      { body: { changed: 1, kept: 0 } },
    ])
    const dialog = renderModal()

    await choose(dialog, ['mains'])
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Something went wrong.',
    )
    expect(
      dialog.queryByRole('button', { name: 'Remove labels' }),
    ).not.toBeInTheDocument()

    await click(dialog, 'Try again')

    expect(
      dialog.getByRole('heading', { name: 'Confirm the change' }),
    ).toHaveFocus()
    expect(
      await dialog.findByText('Remove “mains” from 1 recipe.'),
    ).toBeInTheDocument()
  })

  it('stays open and says why when the labels couldn’t be changed', async () => {
    api(undefined, { status: 401, body: { message: 'Sign in to continue.' } })
    const dialog = renderModal()
    await choose(dialog, ['quick'], 'fast')

    await dialog.findByText('Change “quick” to “fast” on 3 recipes.')

    await click(dialog, 'Change labels')

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Sign in to continue.',
    )
    expect(dialog.getByRole('button', { name: 'Change labels' })).toBeEnabled()
    expect(onChanged).not.toHaveBeenCalled()
    expect(closeModal).not.toHaveBeenCalled()
  })

  it('doesn’t close while the change is being made', async () => {
    let answer: VoidFunction | undefined
    api()
    const dialog = renderModal()
    await choose(dialog, ['quick'], 'fast')
    await dialog.findByText('Change “quick” to “fast” on 3 recipes.')
    jest.mocked(globalThis.fetch).mockImplementationOnce(
      () =>
        new Promise(resolve => {
          answer = () => resolve(json({ changed: 3, kept: 0 }) as never)
        }),
    )

    await click(dialog, 'Change labels')
    await click(dialog, 'Close')
    expect(closeModal).not.toHaveBeenCalled()

    await act(async () => answer?.())
    expect(closeModal).toHaveBeenCalledWith('EditLabelsModal')
  })
})
