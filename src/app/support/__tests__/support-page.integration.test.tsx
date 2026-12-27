import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { signIn, useSession } from 'next-auth/react'
import SupportPage, { generateMetadata } from '../page'
import { OFFLINE_MESSAGE } from '@/constants/offline'
import { supportConfigured } from '@/server/support'
import { loadPage } from '@/utils/page-load'
import type { SupportState } from '@/schemas/types'

jest.mock('next-auth/react', () => ({
  useSession: jest.fn(),
  signIn: jest.fn(),
}))
jest.mock('next/navigation', () => ({
  notFound: jest.fn(() => {
    throw new Error('NEXT_HTTP_ERROR_FALLBACK;404')
  }),
}))
// Whether Stripe's keys are set, which the page reads when it's built
jest.mock('@/server/support', () => ({ supportConfigured: jest.fn() }))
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

const sessionIs = (status: 'authenticated' | 'unauthenticated') =>
  jest.mocked(useSession).mockReturnValue({ status } as never)

// What each button asked the API for
const posts = () =>
  jest
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === 'POST')
    .map(([url, init]) => [url, JSON.parse(String(init?.body))])

// How many times the page has looked at the person's support
const looks = () =>
  jest.mocked(fetch).mock.calls.filter(([url]) => url === SUPPORT).length

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const region = (name: string) => screen.getByRole('region', { name })
const tierButton = (label: string) =>
  screen.findByRole('button', { name: label })

// Lets the fake clock run on, and what was waiting on it, such as the
// API's answer, come back
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms))

// The page as Stripe sends the person back to it, saying how, once their
// support has loaded. The clock is fake, so its looks for a new tier can be
// counted.
async function renderBack(from: string) {
  jest.useFakeTimers()
  globalThis.history.replaceState({}, '', `/support?support=${from}&from=mail`)
  render(<SupportPage />)
  await wait(0)
}

beforeEach(() => {
  jest.mocked(supportConfigured).mockReturnValue(true)
  sessionIs('authenticated')
  stored = { available: true }
  // A fresh copy each time, as the API sends
  globalThis.fetch = jest.fn(async (url: string) =>
    url in pages ? reply(200, { url: pages[url] }) : reply(200, { ...stored }),
  ) as never
})

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
  globalThis.history.replaceState({}, '', '/')
})

describe('app/support', () => {
  it('is found, and named, only once support is set up', () => {
    expect(generateMetadata()).toEqual({
      title: 'Support Feast Planner | Feast Planner',
      description:
        'Everything in Feast Planner is free. If it helps you, you can support it.',
    })

    jest.mocked(supportConfigured).mockReturnValue(false)

    expect(() => SupportPage()).toThrow('NEXT_HTTP_ERROR_FALLBACK;404')
    // The 404 falls back to the site's title, rather than naming this page
    expect(generateMetadata()).toEqual({})
  })

  it('has someone signed out sign in first, back to this page', async () => {
    sessionIs('unauthenticated')
    render(<SupportPage />)

    await userEvent.click(button('Sign in to support'))
    await userEvent.click(button('Sign in to pay what you want'))

    expect(jest.mocked(signIn).mock.calls).toEqual([
      ['google', { callbackUrl: '/support' }],
      ['google', { callbackUrl: '/support' }],
    ])
    expect(
      screen.getByText(
        'Your support is tied to your Feast Planner account, so you can manage it later.',
      ),
    ).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('says offline that signing in needs the internet', () => {
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    sessionIs('unauthenticated')

    render(<SupportPage />)

    for (const name of ['Sign in to support', 'Sign in to pay what you want']) {
      expect(button(name)).toBeDisabled()
      expect(button(name)).toHaveAttribute('title', OFFLINE_MESSAGE)
    }
  })

  it('prices the tiers each month, or each year, and opens Stripe for the one chosen, waiting on its button alone', async () => {
    render(<SupportPage />)
    await tierButton('Support at Tasty · $3 a month')
    expect(fetch).toHaveBeenCalledWith(SUPPORT, { credentials: 'include' })
    expect(
      screen.getByRole('radio', { name: 'Tasty $3 a month A good meal.' }),
    ).toBeChecked()

    await userEvent.click(screen.getByRole('radio', { name: /^Yearly/ }))
    await userEvent.click(
      screen.getByRole('radio', {
        name: 'Delicious $50 a year Worth coming back for.',
      }),
    )
    // Stripe's answer, held back so what shows while it opens can be seen
    const answer = Promise.withResolvers<Response>()
    jest.mocked(fetch).mockImplementationOnce(() => answer.promise)
    await userEvent.click(button('Support at Delicious · $50 a year'))

    const chosen = button('Support at Delicious · $50 a year')
    expect(chosen).toHaveAttribute('aria-busy', 'true')
    expect(chosen).toBeDisabled()
    expect(button('Choose an amount')).toBeDisabled()
    expect(button('Choose an amount')).not.toHaveAttribute('aria-busy')
    expect(screen.getByRole('radio', { name: 'Monthly' })).toBeDisabled()
    expect(screen.getByRole('radio', { name: /^Tasty/ })).toBeDisabled()
    expect(posts()).toEqual([
      [
        `${SUPPORT}/checkout`,
        { kind: 'tier', tier: 'delicious', interval: 'year' },
      ],
    ])
    expect(loadPage).not.toHaveBeenCalled()

    await act(async () => answer.resolve(reply(200, { url: CHECKOUT })))

    expect(loadPage).toHaveBeenCalledWith(CHECKOUT)
  })

  it('opens Stripe to pay what they want, once', async () => {
    render(<SupportPage />)
    await tierButton('Support at Tasty · $3 a month')

    await userEvent.click(button('Choose an amount'))

    expect(posts()).toEqual([[`${SUPPORT}/checkout`, { kind: 'once' }]])
    expect(loadPage).toHaveBeenCalledWith(CHECKOUT)
  })

  it('thanks a supporter at their tier, marked on the menu, with the way to manage it at Stripe, coming back here', async () => {
    stored = { available: true, tier: 'delicious' }
    render(<SupportPage />)

    const yours = await screen.findByRole('region', { name: 'Your support' })
    expect(yours).toHaveTextContent(
      'You support Feast Planner at Delicious. Thank you!',
    )
    const tiers = within(
      screen.getByRole('list', { name: 'Tiers' }),
    ).getAllByRole('listitem')
    expect(tiers[1]).toHaveTextContent(/^Delicious .*Your tier$/)
    expect(screen.getAllByText('Your tier')).toHaveLength(1)
    expect(
      screen.queryByRole('group', { name: 'Tier' }),
    ).not.toBeInTheDocument()
    expect(button('Choose an amount')).toBeEnabled()

    const manage = within(yours).getByRole('button', {
      name: 'Manage your support',
    })
    expect(manage).toHaveAccessibleDescription(
      'Change or cancel your tier, change your card, or see your invoices, at Stripe.',
    )
    await userEvent.click(manage)

    expect(posts()).toEqual([[`${SUPPORT}/portal`, { returnTo: 'support' }]])
    expect(loadPage).toHaveBeenCalledWith(PORTAL)
  })

  it('says why Stripe couldn’t be opened by the tier’s button, and looks again, showing a tier the page didn’t', async () => {
    render(<SupportPage />)
    await tierButton('Support at Tasty · $3 a month')
    // Their tier came while the page was open, from another tab
    stored = { available: true, tier: 'tasty' }
    jest
      .mocked(fetch)
      .mockImplementationOnce(async () => reply(409, { message: ALREADY }))
    await userEvent.click(button('Support at Tasty · $3 a month'))

    expect(
      await screen.findByRole('region', { name: 'Your support' }),
    ).toHaveTextContent('You support Feast Planner at Tasty. Thank you!')
    expect(within(region('The menu')).getByRole('alert')).toHaveTextContent(
      ALREADY,
    )
    expect(loadPage).not.toHaveBeenCalled()
  })

  it('says why Stripe couldn’t be opened to pay what they want by that button alone', async () => {
    render(<SupportPage />)
    await tierButton('Support at Tasty · $3 a month')
    jest
      .mocked(fetch)
      .mockImplementationOnce(() => Promise.reject(new TypeError('Failed')))

    await userEvent.click(button('Choose an amount'))

    expect(
      await within(region('Off the menu')).findByRole('alert'),
    ).toHaveTextContent(OPEN_FAILED)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(button('Choose an amount')).toBeEnabled()
    expect(loadPage).not.toHaveBeenCalled()
  })

  it('says so when their support can’t be loaded, still offering the tiers', async () => {
    jest.mocked(fetch).mockResolvedValue(reply(500))

    render(<SupportPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED)
    expect(button('Support at Tasty · $3 a month')).toBeEnabled()
  })

  it('offers nothing to pay for once the server says support isn’t available', async () => {
    stored = { available: false }

    render(<SupportPage />)

    expect(
      await screen.findByText(
        'Support isn’t available right now. Try again later.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: 'The menu' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: 'Off the menu' }),
    ).not.toBeInTheDocument()
  })

  it('thanks them back from subscribing, looking again every 2 seconds until their tier shows', async () => {
    const entries = globalThis.history.length

    await renderBack('subscribed')

    const thanks = screen.getByRole('status')
    expect(thanks).toHaveTextContent(`${THANKS}${TIER_TO_COME}`)
    expect(thanks.parentElement).toHaveFocus()
    // The mark alone is taken out, in place, so a reload doesn't thank them
    expect(globalThis.location.href).toBe(
      `${globalThis.location.origin}/support?from=mail`,
    )
    expect(globalThis.history).toHaveLength(entries)
    expect(looks()).toBe(1)

    await wait(1999)
    expect(looks()).toBe(1)
    await wait(1)
    expect(looks()).toBe(2)

    stored = { available: true, tier: 'tasty' }
    await wait(2000)
    expect(looks()).toBe(3)
    expect(region('Your support')).toHaveTextContent(
      'You support Feast Planner at Tasty. Thank you!',
    )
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

    for (let look = 3; look <= 15; look += 1) await wait(2000)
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

  it('thanks them back from paying once, with no tier to wait for', async () => {
    await renderBack('paid')

    const thanks = screen.getByRole('status')
    expect(thanks).toHaveTextContent(THANKS_ALONE)
    expect(thanks.parentElement).toHaveFocus()

    await wait(2000)
    expect(looks()).toBe(1)
  })

  it('thanks them back from subscribing when their support can’t be loaded, looking no more', async () => {
    jest.mocked(fetch).mockResolvedValue(reply(500))

    await renderBack('subscribed')

    expect(screen.getByRole('alert')).toHaveTextContent(LOAD_FAILED)
    const thanks = screen.getByRole('status')
    expect(thanks).toHaveTextContent(THANKS_ALONE)
    expect(thanks.parentElement).toHaveFocus()

    await wait(2000)
    expect(looks()).toBe(1)
  })
})
