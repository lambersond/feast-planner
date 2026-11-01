import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ShareModal } from './share-modal'
import { useModals } from '@/hooks/use-modals'

jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

const RECIPE = { id: 7, title: 'Cornbread' }
const TOKEN = 'a'.repeat(43)
const LINK = `http://localhost/share/${TOKEN}`
const closeModal = jest.fn()

const json = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// The API: each POST gives the next of `paths`, and DELETE stops it
function api(paths = [`/share/${TOKEN}`], stopStatus = 204) {
  const left = [...paths]
  globalThis.fetch = jest.fn((_url: string, init?: RequestInit) => {
    if (init?.method === 'DELETE') return json({}, stopStatus)
    const path = left.shift()
    return path
      ? json({ path, expiresAt: '2026-12-01T12:00:00.000Z' })
      : json({ message: 'You can make up to 20 share links a day.' }, 429)
  }) as never
}

function renderModal() {
  render(<ShareModal recipe={RECIPE} />)
  return screen.getByRole('dialog', { name: 'Share a copy' })
}

const sent = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url, init]) => [url, init?.method])

function browserCan({ copy = true, share = false } = {}) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: jest.fn(() =>
        copy ? Promise.resolve() : Promise.reject(new Error('Blocked')),
      ),
    },
  })
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: share ? jest.fn(() => Promise.resolve()) : undefined,
  })
}

beforeEach(() => {
  jest.mocked(useModals).mockReturnValue({ openModal: jest.fn(), closeModal })
  browserCan()
})

describe('components/modals/share-modal', () => {
  it('shows the person’s link to the recipe, and what it gives', async () => {
    api()
    const dialog = renderModal()

    expect(
      await within(dialog).findByRole('textbox', { name: 'Link' }),
    ).toHaveValue(LINK)
    expect(
      within(dialog).getByText(
        'Anyone signed in who opens this link can add a copy of this recipe to their recipes. The link works for 30 days.',
      ),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(
        'It works until December 1, 2026, and gives the recipe as it was when the link was made.',
      ),
    ).toBeInTheDocument()
    expect(sent()).toEqual([['/api/recipe/7/share', 'POST']])
  })

  it('copies the link, and says so', async () => {
    api()
    const dialog = renderModal()

    await userEvent.click(
      await within(dialog).findByRole('button', { name: 'Copy link' }),
    )

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(LINK)
    expect(await within(dialog).findByText('Link copied.')).toBeInTheDocument()
  })

  it('says when the browser wouldn’t copy the link', async () => {
    api()
    browserCan({ copy: false })
    const dialog = renderModal()

    await userEvent.click(
      await within(dialog).findByRole('button', { name: 'Copy link' }),
    )

    expect(
      await within(dialog).findByText(
        'Your browser didn’t let Feast Planner copy the link.',
      ),
    ).toBeInTheDocument()
  })

  it('hands the link to an app where the browser can', async () => {
    api()
    browserCan({ share: true })
    const dialog = renderModal()

    await userEvent.click(
      await within(dialog).findByRole('button', { name: 'Share…' }),
    )

    expect(navigator.share).toHaveBeenCalledWith({
      title: 'Cornbread',
      url: LINK,
    })
  })

  it('offers no Share… where the browser can’t', async () => {
    api()
    const dialog = renderModal()

    await within(dialog).findByRole('button', { name: 'Copy link' })
    expect(
      within(dialog).queryByRole('button', { name: 'Share…' }),
    ).not.toBeInTheDocument()
  })

  it('stops sharing, then makes a new link', async () => {
    const next = 'b'.repeat(43)
    api([`/share/${TOKEN}`, `/share/${next}`])
    const dialog = renderModal()

    await userEvent.click(
      await within(dialog).findByRole('button', { name: 'Stop sharing' }),
    )
    expect(
      await within(dialog).findByText(
        'Sharing stopped. The link no longer works.',
      ),
    ).toBeInTheDocument()
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument()

    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Make a new link' }),
    )

    expect(
      await within(dialog).findByRole('textbox', { name: 'Link' }),
    ).toHaveValue(`http://localhost/share/${next}`)
    expect(sent()).toEqual([
      ['/api/recipe/7/share', 'POST'],
      ['/api/recipe/7/share', 'DELETE'],
      ['/api/recipe/7/share', 'POST'],
    ])
  })

  it('keeps the link when it couldn’t be stopped, and says so', async () => {
    api(undefined, 500)
    const dialog = renderModal()

    await userEvent.click(
      await within(dialog).findByRole('button', { name: 'Stop sharing' }),
    )

    expect(
      await within(dialog).findByText(
        'Sharing couldn’t be stopped. Try again.',
      ),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: 'Link' })).toHaveValue(
      LINK,
    )
  })

  it('says why no link could be made, and tries again', async () => {
    api([])
    const dialog = renderModal()

    expect(
      await within(dialog).findByText(
        'You can make up to 20 share links a day.',
      ),
    ).toBeInTheDocument()

    api()
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Try again' }),
    )

    expect(
      await within(dialog).findByRole('textbox', { name: 'Link' }),
    ).toHaveValue(LINK)
  })

  it('closes', async () => {
    api()
    const dialog = renderModal()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))

    expect(closeModal).toHaveBeenCalledWith('ShareModal')
  })
})
