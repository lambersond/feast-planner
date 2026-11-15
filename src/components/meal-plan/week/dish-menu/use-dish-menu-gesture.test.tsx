import { act, fireEvent, render, screen } from '@testing-library/react'
import Link from 'next/link'
import { useDishMenuGesture } from './use-dish-menu-gesture'

// jsdom has no pointer events, which a long press goes by
class TestPointerEvent extends MouseEvent {
  pointerId: number
  pointerType: string
  isPrimary: boolean

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init)
    this.pointerId = init.pointerId ?? 1
    this.pointerType = init.pointerType ?? 'mouse'
    this.isPrimary = init.isPrimary ?? true
  }
}

const onOpen = jest.fn()
const vibrate = jest.fn()

// A dish's link, as the dish menu has it, opened by the browser's own menu
// as the popover does
function Dish({ busy = false }: Readonly<{ busy?: boolean }>) {
  const { open, setOpen, handlers } = useDishMenuGesture({ busy, onOpen })
  return (
    <>
      <Link
        href='/recipes/1'
        onContextMenu={event => {
          event.preventDefault()
          setOpen(true)
        }}
        {...handlers}
      >
        Chili
      </Link>
      <output aria-label='Menu'>{open ? 'open' : 'shut'}</output>
    </>
  )
}

const dish = () => screen.getByRole('link', { name: 'Chili' })
const menu = () => screen.getByRole('status', { name: 'Menu' })
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms))

// A pointer at `x`, `y`, a finger unless `more` says otherwise
const at = (x: number, y: number, more: PointerEventInit = {}) => ({
  pointerId: 1,
  pointerType: 'touch',
  clientX: x,
  clientY: y,
  ...more,
})

// Holds a pointer still on the dish for `ms`, still down
function hold(ms: number, more: PointerEventInit = {}) {
  fireEvent.pointerDown(dish(), at(100, 200, more))
  wait(ms)
}

// Lifts it, and the click the browser sends after: whether it went on to
// follow the link
function lift(more: PointerEventInit = {}) {
  fireEvent.pointerUp(dish(), at(100, 200, more))
  return fireEvent.click(dish(), { detail: 1 })
}

beforeEach(() => {
  jest.useFakeTimers()
  globalThis.PointerEvent = TestPointerEvent as unknown as typeof PointerEvent
  Object.defineProperty(navigator, 'vibrate', {
    configurable: true,
    value: vibrate,
  })
})

afterEach(() => {
  jest.useRealTimers()
})

describe('components/meal-plan/week/dish-menu/use-dish-menu-gesture', () => {
  it('opens on a finger held still for half a second, with a buzz', () => {
    render(<Dish />)

    hold(499)
    expect(menu()).toHaveTextContent('shut')
    wait(1)

    expect(menu()).toHaveTextContent('open')
    expect(vibrate).toHaveBeenCalledWith(10)
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a pen', 'pen', 'open'],
    // A mouse holds to select or drag
    ['a mouse', 'mouse', 'shut'],
  ])('opens on %s held still: %s', (_, pointerType, shown) => {
    render(<Dish />)

    hold(600, { pointerType })

    expect(menu()).toHaveTextContent(shown)
  })

  it('stays open, and doesn’t open the recipe, once a long press lets go', () => {
    render(<Dish />)
    hold(500)

    // The click a long press ends in isn't followed
    expect(lift()).toBe(false)
    expect(menu()).toHaveTextContent('open')
  })

  it('still opens the recipe on a tap, or a click after a long press', () => {
    render(<Dish />)

    hold(200)
    expect(lift()).toBe(true)
    wait(500)
    expect(menu()).toHaveTextContent('shut')

    hold(500)
    lift()
    // The next tap is the dish's again
    hold(100)
    expect(lift()).toBe(true)
  })

  it('opens the recipe on Enter even straight after a long press', () => {
    render(<Dish />)
    hold(500)

    // A keyboard's click has no detail
    expect(fireEvent.click(dish(), { detail: 0 })).toBe(true)
  })

  it.each([
    ['moves to scroll', () => fireEvent.pointerMove(dish(), at(100, 215))],
    ['slides sideways', () => fireEvent.pointerMove(dish(), at(85, 200))],
    [
      'is taken for a scroll',
      () => fireEvent.pointerCancel(dish(), at(100, 200)),
    ],
    ['lifts early', () => fireEvent.pointerUp(dish(), at(100, 200))],
  ])('lets go of a finger that %s', (_, then) => {
    render(<Dish />)

    hold(300)
    then()
    wait(300)

    expect(menu()).toHaveTextContent('shut')
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('holds through a little drift', () => {
    render(<Dish />)

    hold(300)
    fireEvent.pointerMove(dish(), at(104, 206))
    wait(200)

    expect(menu()).toHaveTextContent('open')
  })

  it('leaves a second finger, as for zooming, to the browser', () => {
    render(<Dish />)

    hold(600, { pointerId: 2, isPrimary: false })

    expect(menu()).toHaveTextContent('shut')
  })

  it('lets go once a second finger lands anywhere, as to zoom', () => {
    render(<Dish />)

    hold(300)
    fireEvent.pointerDown(document.body, at(100, 400, { pointerId: 2 }))
    wait(300)

    expect(menu()).toHaveTextContent('shut')
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('opens on a right-click', () => {
    render(<Dish />)

    expect(fireEvent.contextMenu(dish())).toBe(false)

    expect(menu()).toHaveTextContent('open')
    expect(onOpen).toHaveBeenCalledTimes(1)
  })

  it('takes the browser’s own long press, as Android’s, as the press’s', () => {
    render(<Dish />)

    hold(400)
    fireEvent.contextMenu(dish())
    wait(400)

    expect(menu()).toHaveTextContent('open')
    expect(onOpen).toHaveBeenCalledTimes(1)
    expect(lift()).toBe(false)
  })

  it('still opens the recipe on the tap after the browser’s long press, which ends in no click', () => {
    render(<Dish />)
    hold(400)
    fireEvent.contextMenu(dish())
    fireEvent.pointerUp(dish(), at(100, 200))

    hold(100)

    expect(lift()).toBe(true)
  })

  it.each([
    ['Shift+F10', { key: 'F10', shiftKey: true }],
    ['the menu key', { key: 'ContextMenu' }],
  ])('opens on %s', (_, key) => {
    render(<Dish />)

    const typed = fireEvent.keyDown(dish(), key)

    expect(typed).toBe(false)
    expect(menu()).toHaveTextContent('open')
  })

  it('leaves other keys to the link', () => {
    render(<Dish />)

    expect(fireEvent.keyDown(dish(), { key: 'F10' })).toBe(true)
    expect(fireEvent.keyDown(dish(), { key: 'Enter' })).toBe(true)
    expect(menu()).toHaveTextContent('shut')
  })

  it('stays shut while the dish is busy, and a long press still doesn’t open the recipe', () => {
    render(<Dish busy />)

    hold(600)
    fireEvent.contextMenu(dish())
    fireEvent.keyDown(dish(), { key: 'ContextMenu' })

    expect(menu()).toHaveTextContent('shut')
    expect(onOpen).not.toHaveBeenCalled()
    expect(vibrate).not.toHaveBeenCalled()
    expect(lift()).toBe(false)
    // A tap is the link's
    hold(100)
    expect(lift()).toBe(true)
  })

  it('doesn’t open once the dish has gone mid-press', () => {
    const { unmount } = render(<Dish />)

    hold(300)
    unmount()
    wait(300)

    expect(onOpen).not.toHaveBeenCalled()
    expect(vibrate).not.toHaveBeenCalled()
  })
})
