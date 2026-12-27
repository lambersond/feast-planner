import { act, renderHook, waitFor } from '@testing-library/react'
import { useOpenSetting } from './use-open-setting'
import type { SettingKey } from './types'

const address = () =>
  `${globalThis.location.pathname}${globalThis.location.search}`

// The page as the browser has it, at its own entry in the history, leaving
// out the settings `hidden`
function landOn(path: string, hidden: SettingKey[] = []) {
  globalThis.history.pushState(undefined, '', path)
  return renderHook(props => useOpenSetting(props), { initialProps: hidden })
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('app/account/use-open-setting', () => {
  it('opens a setting in a new entry of the history, keeping the rest of the address', () => {
    const { result } = landOn('/account?from=mail')
    const entries = globalThis.history.length

    act(() => result.current.openSetting('reminder'))

    expect(result.current.open).toBe('reminder')
    expect(address()).toBe('/account?from=mail&open=reminder')
    expect(globalThis.history).toHaveLength(entries + 1)
  })

  it('closes by going back, once', async () => {
    const { result } = landOn('/account')
    act(() => result.current.openSetting('reminder'))
    const back = jest.spyOn(globalThis.history, 'back')

    act(() => {
      result.current.close()
      // Again before Back's done, as a quick second Escape would
      result.current.close()
    })

    expect(back).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(result.current.open).toBeUndefined())
    expect(address()).toBe('/account')
  })

  it('closes when the browser goes back', async () => {
    const { result } = landOn('/account')
    act(() => result.current.openSetting('household'))

    act(() => globalThis.history.back())

    await waitFor(() => expect(result.current.open).toBeUndefined())
    expect(address()).toBe('/account')
  })

  it('opens what a link’s address says, and closes it in place', () => {
    const { result } = landOn('/account?open=support')
    const entries = globalThis.history.length
    const back = jest.spyOn(globalThis.history, 'back')

    expect(result.current.open).toBe('support')

    act(() => result.current.close())

    expect(result.current.open).toBeUndefined()
    expect(back).not.toHaveBeenCalled()
    expect(address()).toBe('/account')
    expect(globalThis.history).toHaveLength(entries)
  })

  it('switches to another setting in place, which one Back still closes', async () => {
    const { result } = landOn('/account')
    act(() => result.current.openSetting('reminder'))
    const entries = globalThis.history.length

    act(() => result.current.switchTo('device'))

    expect(result.current.open).toBe('device')
    expect(address()).toBe('/account?open=device')
    expect(globalThis.history).toHaveLength(entries)

    act(() => result.current.close())
    await waitFor(() => expect(address()).toBe('/account'))
    expect(result.current.open).toBeUndefined()
  })

  it('gives focus to the closed setting’s row', () => {
    const { result } = landOn('/account?open=save')
    const row = document.createElement('button')
    document.body.append(row)
    act(() => result.current.rowRef('save')(row))

    act(() => result.current.close())

    expect(row).toHaveFocus()
    row.remove()
  })

  // As support, once the server says it can't be paid
  it('closes a setting once the page leaves it out, so closing the next one comes back to its row', async () => {
    const { result, rerender } = landOn('/account?open=support')
    const entries = globalThis.history.length

    rerender(['support'])

    expect(result.current.open).toBeUndefined()
    expect(address()).toBe('/account')
    expect(globalThis.history).toHaveLength(entries)

    const row = document.createElement('button')
    document.body.append(row)
    act(() => result.current.rowRef('reminder')(row))
    act(() => result.current.openSetting('reminder'))
    act(() => result.current.close())

    await waitFor(() => expect(row).toHaveFocus())
    expect(address()).toBe('/account')
    row.remove()
  })
})
