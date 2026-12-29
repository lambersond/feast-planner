import { act } from '@testing-library/react'

// For tests of controls that keep room for themselves at the end of the
// page. jsdom lays nothing out, and its ResizeObserver never reports.

/**
 * Has ResizeObserver report sizes, and returns `resize`: it makes an
 * element `height` pixels tall, and tells whatever is watching it.
 */
export function watchResizes() {
  const watching = new Map<Element, ResizeObserverCallback>()

  jest.mocked(ResizeObserver).mockImplementation(callback => ({
    observe: element => watching.set(element, callback),
    unobserve: element => watching.delete(element),
    disconnect: () => {
      for (const [element, watcher] of watching) {
        if (watcher === callback) watching.delete(element)
      }
    },
  }))

  return function resize(element: HTMLElement, height: number) {
    Object.defineProperty(element, 'offsetHeight', {
      configurable: true,
      value: height,
    })
    const watcher = watching.get(element)
    act(() => watcher?.([], {} as ResizeObserver))
  }
}
