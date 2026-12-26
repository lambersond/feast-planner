import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SupportSection } from './support-section'
import { loadPage } from '@/utils/page-load'

jest.mock('@/utils/page-load', () => ({ loadPage: jest.fn() }))

const SUPPORT = '/api/account/support'
const CHECKOUT = 'https://checkout.stripe.com/c/pay/cs_test_fake'
const PORTAL = 'https://billing.stripe.com/p/session/test_fake'
const OPEN_FAILED = 'Stripe couldn’t be opened. Try again.'
const ALREADY =
  'You already support Feast Planner. To change your tier, choose Manage your support.'

const reply = (status: number, body?: unknown) =>
  ({ ok: status < 400, status, json: async () => body }) as Response

// The person's support as the API has it, and the Stripe page each asks for
let stored: unknown
const pages: Record<string, string> = {
  [`${SUPPORT}/checkout`]: CHECKOUT,
  [`${SUPPORT}/portal`]: PORTAL,
}

// What each choice asked the API for
const posts = () =>
  jest
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === 'POST')
    .map(([url, init]) => [url, JSON.parse(String(init?.body))])

const button = (name: string) => screen.getByRole('button', { name })
const choose = (name: string) => userEvent.click(button(name))

async function renderSection() {
  render(<SupportSection />)
  await screen.findByText(
    'Stripe takes the payment. Feast Planner never sees your card.',
  )
}

beforeEach(() => {
  stored = { available: true, canManage: false }
  globalThis.fetch = jest.fn(async (url: string) =>
    url in pages ? reply(200, { url: pages[url] }) : reply(200, stored),
  ) as never
})

afterEach(() => {
  globalThis.history.replaceState({}, '', '/')
})

describe('app/account/support-section', () => {
  it('shows each tier’s monthly price once it loads, and its yearly one when chosen', async () => {
    render(<SupportSection />)

    expect(screen.getByLabelText('Loading your support')).toBeInTheDocument()
    expect(await screen.findByRole('radio', { name: 'Monthly' })).toBeChecked()
    expect(fetch).toHaveBeenCalledWith(SUPPORT, { credentials: 'include' })
    for (const price of ['$3 a month', '$5 a month', '$8 a month']) {
      expect(screen.getByText(price)).toBeInTheDocument()
    }
    expect(
      screen.queryByRole('button', { name: 'Manage your support' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: 'Yearly' }))

    for (const price of ['$30 a year', '$50 a year', '$80 a year']) {
      expect(screen.getByText(price)).toBeInTheDocument()
    }
    expect(screen.queryByText('$3 a month')).not.toBeInTheDocument()
  })

  it('opens Stripe to pay for the tier chosen, waiting on its button alone', async () => {
    await renderSection()
    await userEvent.click(screen.getByRole('radio', { name: 'Yearly' }))
    // Stripe's answer, held back so what shows while it opens can be seen
    const answer = Promise.withResolvers<Response>()
    jest.mocked(fetch).mockImplementationOnce(() => answer.promise)

    await choose('Choose Delicious')

    expect(button('Choose Delicious')).toHaveAttribute('aria-busy', 'true')
    expect(button('Choose Delicious')).toBeDisabled()
    expect(button('Choose Tasty')).toBeDisabled()
    expect(button('Choose Tasty')).not.toHaveAttribute('aria-busy')
    expect(button('Pay what you want')).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'Monthly' })).toBeDisabled()
    expect(fetch).toHaveBeenLastCalledWith(`${SUPPORT}/checkout`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        kind: 'tier',
        tier: 'delicious',
        interval: 'year',
      }),
    })
    expect(loadPage).not.toHaveBeenCalled()

    await act(async () => answer.resolve(reply(200, { url: CHECKOUT })))

    expect(loadPage).toHaveBeenCalledWith(CHECKOUT)
  })

  it('opens Stripe to pay what they want, once', async () => {
    await renderSection()

    await choose('Pay what you want')

    expect(posts()).toEqual([[`${SUPPORT}/checkout`, { kind: 'once' }]])
    expect(loadPage).toHaveBeenCalledWith(CHECKOUT)
  })

  it('thanks a supporter at their tier, offering no other, with the way to manage it at Stripe', async () => {
    stored = { available: true, tier: 'delicious', canManage: true }
    await renderSection()

    expect(
      screen.getByRole('region', { name: 'Support Feast Planner' }),
    ).toHaveTextContent('You support Feast Planner at Delicious. Thank you!')
    expect(
      screen.queryByRole('button', { name: /^Choose / }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Pay what you want' }),
    ).not.toBeInTheDocument()

    await choose('Manage your support')

    expect(posts()).toEqual([[`${SUPPORT}/portal`, {}]])
    expect(loadPage).toHaveBeenCalledWith(PORTAL)
  })

  it('offers the choices beside the way to manage support to someone who’s paid before', async () => {
    stored = { available: true, canManage: true }
    await renderSection()

    expect(button('Choose Tasty')).toBeEnabled()
    expect(button('Pay what you want')).toBeEnabled()
    expect(button('Manage your support')).toBeEnabled()
  })

  it.each([
    [
      'in the API’s words',
      async (): Promise<Response> => reply(409, { message: ALREADY }),
      ALREADY,
    ],
    [
      'when it can’t be reached',
      (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch')),
      OPEN_FAILED,
    ],
  ])(
    'says why Stripe couldn’t be opened, %s, so they can choose again',
    async (_when, answer, message) => {
      await renderSection()
      jest.mocked(fetch).mockImplementationOnce(answer)

      await choose('Choose Tasty')

      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(button('Choose Tasty')).toBeEnabled()
      expect(button('Pay what you want')).toBeEnabled()
      expect(loadPage).not.toHaveBeenCalled()
    },
  )

  it('says so when the person’s support can’t be loaded', async () => {
    jest.mocked(fetch).mockResolvedValue(reply(500))

    render(<SupportSection />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your support couldn’t be loaded. Refresh the page to try again.',
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says when support isn’t available, with nothing to choose', async () => {
    stored = { available: false, canManage: false }
    render(<SupportSection />)

    expect(
      await screen.findByText('Support isn’t available right now.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('thanks them once they’re back from paying, taking that out of the address alone', async () => {
    globalThis.history.replaceState({}, '', '/account?support=thanks&from=mail')

    await renderSection()

    const thanks = screen.getByRole('status')
    expect(thanks).toHaveTextContent('Thank you for supporting Feast Planner!')
    expect(thanks).toHaveTextContent(
      'A new tier can take a minute to show here.',
    )
    expect(globalThis.location.pathname).toBe('/account')
    expect(globalThis.location.search).toBe('?from=mail')
  })

  it('stops waiting for Stripe when the browser brings the page back as it was left', async () => {
    await renderSection()
    await choose('Choose Tasty')
    expect(loadPage).toHaveBeenCalledWith(CHECKOUT)

    // Shown other than from the browser's cache, it's still on its way
    act(() => {
      globalThis.dispatchEvent(
        new PageTransitionEvent('pageshow', { persisted: false }),
      )
    })
    expect(button('Choose Tasty')).toHaveAttribute('aria-busy', 'true')

    act(() => {
      globalThis.dispatchEvent(
        new PageTransitionEvent('pageshow', { persisted: true }),
      )
    })
    expect(button('Choose Tasty')).toBeEnabled()
    expect(button('Choose Tasty')).not.toHaveAttribute('aria-busy')
    expect(button('Pay what you want')).toBeEnabled()
  })
})
