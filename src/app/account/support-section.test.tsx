import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SupportSection } from './support-section'
import { loadPage } from '@/utils/page-load'
import type { SupportState } from '@/schemas/types'

jest.mock('@/utils/page-load', () => ({ loadPage: jest.fn() }))

const SUPPORT = '/api/account/support'
const CHECKOUT = 'https://checkout.stripe.com/c/pay/cs_test_fake'
const PORTAL = 'https://billing.stripe.com/p/session/test_fake'
const OPEN_FAILED = 'Stripe couldn’t be opened. Try again.'
const ALREADY =
  'You already support Feast Planner. To change your tier, choose Manage your support.'
const LOAD_FAILED =
  'Your support couldn’t be loaded. Refresh the page to try again.'
const THANKS = 'Thank you for supporting Feast Planner!'
// The thanks with nothing more to say
const THANKS_ALONE = new RegExp(`^${THANKS}$`)
const TIER_TO_COME = 'Your tier will show here in a moment.'
const TIER_LATER =
  'Your tier can take a few minutes to show here. Refresh the page to see it.'

const reply = (status: number, body?: unknown) =>
  ({ ok: status < 400, status, json: async () => body }) as Response

// The person's support as the API has it, and the Stripe page each asks for
let stored: SupportState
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

// How many times the section has looked at the person's support
const looks = () =>
  jest.mocked(fetch).mock.calls.filter(([url]) => url === SUPPORT).length

const button = (name: string) => screen.getByRole('button', { name })
const choose = (name: string) => userEvent.click(button(name))
const section = () =>
  screen.getByRole('region', { name: 'Support Feast Planner' })
const heading = () =>
  screen.getByRole('heading', { name: 'Support Feast Planner' })

async function renderSection() {
  render(<SupportSection />)
  await screen.findByText(
    'Stripe takes the payment. Feast Planner never sees your card.',
  )
}

// Lets the fake clock run on, and what was waiting on it, such as the
// API's answer, come back
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms))

// The page as Stripe sends the person back to it, saying how, once their
// support has loaded. The clock is fake, so the section's looks for a new
// tier can be counted.
async function renderBack(from: string) {
  jest.useFakeTimers()
  globalThis.history.replaceState(
    {},
    '',
    `/account?support=${from}&from=mail#support`,
  )
  render(<SupportSection />)
  await wait(0)
}

beforeEach(() => {
  stored = { available: true }
  // A fresh copy each time, as the API sends
  globalThis.fetch = jest.fn(async (url: string) =>
    url in pages ? reply(200, { url: pages[url] }) : reply(200, { ...stored }),
  ) as never
})

afterEach(() => {
  jest.useRealTimers()
  globalThis.history.replaceState({}, '', '/')
})

describe('app/account/support-section', () => {
  it('describes each tier’s Choose button by its monthly price once it loads, and its yearly one when chosen', async () => {
    render(<SupportSection />)

    expect(screen.getByLabelText('Loading your support')).toBeInTheDocument()
    const tiers = await screen.findByRole('group', {
      name: 'Support it at a tier',
    })
    const often = within(tiers).getByRole('group', { name: 'How often to pay' })
    expect(within(often).getByRole('radio', { name: 'Monthly' })).toBeChecked()
    expect(fetch).toHaveBeenCalledWith(SUPPORT, { credentials: 'include' })
    expect(button('Choose Tasty')).toHaveAccessibleDescription('$3 a month')
    expect(button('Choose Delicious')).toHaveAccessibleDescription('$5 a month')
    expect(button('Choose Chef’s kiss')).toHaveAccessibleDescription(
      '$8 a month',
    )
    expect(
      screen.queryByRole('button', { name: 'Manage your support' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    // Not back from Stripe, so the page stays where it was
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()

    await userEvent.click(within(often).getByRole('radio', { name: 'Yearly' }))

    expect(button('Choose Tasty')).toHaveAccessibleDescription('$30 a year')
    expect(button('Choose Delicious')).toHaveAccessibleDescription('$50 a year')
    expect(button('Choose Chef’s kiss')).toHaveAccessibleDescription(
      '$80 a year',
    )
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
    expect(screen.getByRole('radio', { name: 'Yearly' })).toBeDisabled()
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

    expect(
      screen.getByRole('group', { name: 'Pay what you want' }),
    ).toHaveTextContent(
      'A one-time payment of the amount you choose, from $3 to $500, whenever you like.',
    )

    await choose('Pay what you want')

    expect(posts()).toEqual([[`${SUPPORT}/checkout`, { kind: 'once' }]])
    expect(loadPage).toHaveBeenCalledWith(CHECKOUT)
  })

  it('thanks a supporter at their tier, offering no other, with the way to manage it at Stripe', async () => {
    stored = { available: true, tier: 'delicious' }
    await renderSection()

    expect(section()).toHaveTextContent(
      'You support Feast Planner at Delicious. Thank you!',
    )
    expect(
      screen.getByText(
        'Change or cancel your tier, change your card, or see your invoices, at Stripe.',
      ),
    ).toBeInTheDocument()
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

  it('looks at their support again when Stripe couldn’t be opened, showing a tier the page didn’t', async () => {
    await renderSection()
    // Their tier came while the page was open, from another tab
    stored = { available: true, tier: 'tasty' }
    jest
      .mocked(fetch)
      .mockImplementationOnce(async () => reply(409, { message: ALREADY }))

    await choose('Choose Delicious')

    expect(
      await screen.findByRole('button', { name: 'Manage your support' }),
    ).toBeEnabled()
    expect(section()).toHaveTextContent(
      'You support Feast Planner at Tasty. Thank you!',
    )
    expect(screen.getByRole('alert')).toHaveTextContent(ALREADY)
  })

  it('says so when the person’s support can’t be loaded', async () => {
    jest.mocked(fetch).mockResolvedValue(reply(500))

    render(<SupportSection />)

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('shows nothing once the server says support isn’t set up', async () => {
    stored = { available: false }
    const { container } = render(<SupportSection />)

    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })

  it('thanks them back from subscribing, at the section, looking again every 2 seconds until their tier shows', async () => {
    const entries = globalThis.history.length

    await renderBack('subscribed')

    expect(screen.getByRole('status')).toHaveTextContent(
      `${THANKS}${TIER_TO_COME}`,
    )
    // jsdom doesn't scroll; jest.setup.ts stubs it
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
      block: 'start',
    })
    expect(jest.mocked(Element.prototype.scrollIntoView).mock.contexts).toEqual(
      [heading()],
    )
    expect(heading()).toHaveFocus()
    // The mark alone is taken out, in place, so a reload doesn't thank them
    expect(globalThis.location.href).toBe(
      `${globalThis.location.origin}/account?from=mail#support`,
    )
    expect(globalThis.history.length).toBe(entries)
    expect(looks()).toBe(1)

    await wait(1999)
    expect(looks()).toBe(1)
    await wait(1)
    expect(looks()).toBe(2)

    stored = { available: true, tier: 'tasty' }
    await wait(2000)
    expect(looks()).toBe(3)
    expect(section()).toHaveTextContent(
      'You support Feast Planner at Tasty. Thank you!',
    )
    expect(button('Manage your support')).toBeEnabled()
    expect(screen.getByRole('status')).toHaveTextContent(THANKS_ALONE)

    await wait(10_000)
    expect(looks()).toBe(3)
  })

  it('stops looking for a new tier after 15 more looks, counting one that failed, then says to refresh the page', async () => {
    await renderBack('subscribed')
    jest.mocked(fetch).mockResolvedValueOnce(reply(500))

    await wait(2000)
    expect(looks()).toBe(2)
    // It failed quietly, and the next look is still on its way
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(TIER_TO_COME)
    await wait(2000)
    expect(looks()).toBe(3)

    for (let look = 4; look <= 15; look += 1) await wait(2000)
    expect(looks()).toBe(15)
    expect(screen.getByRole('status')).toHaveTextContent(TIER_TO_COME)

    await wait(2000)
    expect(looks()).toBe(16)
    expect(screen.getByRole('status')).toHaveTextContent(
      `${THANKS}${TIER_LATER}`,
    )

    await wait(10_000)
    expect(looks()).toBe(16)
  })

  it('brings them back to the section from subscribing when their support can’t be loaded, looking no more', async () => {
    jest.mocked(fetch).mockResolvedValue(reply(500))

    await renderBack('subscribed')

    expect(screen.getByRole('alert')).toHaveTextContent(LOAD_FAILED)
    expect(screen.getByRole('status')).toHaveTextContent(THANKS_ALONE)
    expect(heading()).toHaveFocus()

    await wait(2000)
    expect(looks()).toBe(1)
  })

  it('thanks them back from paying once, with no tier to wait for', async () => {
    await renderBack('paid')

    expect(screen.getByRole('status')).toHaveTextContent(THANKS_ALONE)
    expect(heading()).toHaveFocus()

    await wait(2000)
    expect(looks()).toBe(1)
  })

  it('brings them back to the section, thanking nobody, when they come back without paying', async () => {
    await renderBack('back')

    expect(heading()).toHaveFocus()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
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
