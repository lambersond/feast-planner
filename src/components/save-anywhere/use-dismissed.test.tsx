import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useDismissed } from './use-dismissed'

function Tip({ name }: Readonly<{ name: string }>) {
  const [dismissed, dismiss] = useDismissed(name)
  return (
    <button type='button' onClick={dismiss}>
      {`${name}: ${dismissed ? 'dismissed' : 'shown'}`}
    </button>
  )
}

beforeEach(() => {
  localStorage.clear()
})

describe('components/save-anywhere/use-dismissed', () => {
  it('remembers a dismissal in this browser', async () => {
    const { unmount } = render(<Tip name='tip-a' />)
    expect(screen.getByRole('button')).toHaveTextContent('tip-a: shown')

    await userEvent.click(screen.getByRole('button'))

    expect(screen.getByRole('button')).toHaveTextContent('tip-a: dismissed')
    expect(localStorage.getItem('tip-a')).toBe('dismissed')
    unmount()
    render(<Tip name='tip-a' />)
    expect(screen.getByRole('button')).toHaveTextContent('tip-a: dismissed')
  })

  it('tells everything showing it, and only it', async () => {
    render(
      <>
        <Tip name='tip-b' />
        <Tip name='tip-b' />
        <Tip name='tip-c' />
      </>,
    )

    await userEvent.click(screen.getAllByRole('button')[0])

    expect(
      screen.getAllByRole('button').map(button => button.textContent),
    ).toEqual(['tip-b: dismissed', 'tip-b: dismissed', 'tip-c: shown'])
  })

  it('remembers it until the page closes when the browser won’t store it', () => {
    const store = jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Blocked')
      })
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Blocked')
    })
    render(<Tip name='tip-d' />)
    expect(screen.getByRole('button')).toHaveTextContent('tip-d: shown')

    act(() => {
      screen.getByRole('button').click()
    })

    expect(store).toHaveBeenCalled()
    expect(screen.getByRole('button')).toHaveTextContent('tip-d: dismissed')
  })
})
