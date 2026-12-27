import { act, renderHook } from '@testing-library/react'
import { useStripePage } from './use-stripe-page'
import { loadPage } from '@/utils/page-load'

jest.mock('@/utils/page-load', () => ({ loadPage: jest.fn() }))

const CHECKOUT = 'https://checkout.stripe.com/c/pay/cs_test_fake'

// Stripe's address, held back so what shows while it opens can be seen
function heldPage() {
  const answer = Promise.withResolvers<string>()
  return { page: jest.fn(() => answer.promise), answer }
}

const showPage = (persisted: boolean) =>
  act(() => {
    globalThis.dispatchEvent(new PageTransitionEvent('pageshow', { persisted }))
  })

describe('components/support/use-stripe-page', () => {
  it('loads Stripe’s page, saying what’s opening until it does', async () => {
    const { page, answer } = heldPage()
    const { result } = renderHook(() => useStripePage())

    let opened: Promise<void> = Promise.resolve()
    act(() => {
      opened = result.current.open('tasty-month', page)
    })

    expect(result.current.opening).toBe('tasty-month')
    expect(loadPage).not.toHaveBeenCalled()

    await act(async () => {
      answer.resolve(CHECKOUT)
      await opened
    })

    expect(loadPage).toHaveBeenCalledWith(CHECKOUT)
  })

  it('opens nothing else while one is opening', async () => {
    const first = heldPage()
    const second = jest.fn(async () => CHECKOUT)
    const { result } = renderHook(() => useStripePage())
    act(() => {
      void result.current.open('once', first.page)
    })

    await act(() => result.current.open('portal', second))

    expect(second).not.toHaveBeenCalled()
    expect(result.current.opening).toBe('once')
  })

  it('keeps why it couldn’t be opened, by its key, until the next try', async () => {
    const onFailed = jest.fn()
    const { result } = renderHook(() => useStripePage(onFailed))

    await act(() =>
      result.current.open('portal', async () => {
        throw new Error('There’s nothing to manage.')
      }),
    )

    expect(result.current.opening).toBeUndefined()
    expect(result.current.failure).toEqual({
      key: 'portal',
      message: 'There’s nothing to manage.',
    })
    expect(onFailed).toHaveBeenCalledTimes(1)
    expect(loadPage).not.toHaveBeenCalled()

    act(() => {
      void result.current.open('once', heldPage().page)
    })

    expect(result.current.failure).toBeUndefined()
  })

  it('stops waiting when the browser brings the page back as it was left', () => {
    const { result } = renderHook(() => useStripePage())
    act(() => {
      void result.current.open('once', heldPage().page)
    })

    // Shown other than from the browser's cache, it's still on its way
    showPage(false)
    expect(result.current.opening).toBe('once')

    showPage(true)
    expect(result.current.opening).toBeUndefined()
  })
})
