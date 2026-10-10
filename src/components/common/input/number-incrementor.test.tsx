import { useState } from 'react'
import { screen, useUser } from '@test-utils'
import { NumberIncrementor } from './number-incrementor'

function Counter({
  min = 1,
  max = 5,
}: Readonly<{ min?: number; max?: number }>) {
  const [value, setValue] = useState(2)
  return (
    <>
      <label htmlFor='count'>Meals</label>
      <NumberIncrementor
        id='count'
        value={value}
        min={min}
        max={max}
        decrementLabel='Fewer meals'
        incrementLabel='More meals'
        onChange={setValue}
      />
      <output>{value}</output>
    </>
  )
}

describe('components/common/input/number-incrementor', () => {
  it('steps within its limits', async () => {
    const { user } = useUser(<Counter />)
    const fewer = screen.getByRole('button', { name: 'Fewer meals' })
    const more = screen.getByRole('button', { name: 'More meals' })

    await user.click(fewer)
    expect(screen.getByRole('spinbutton', { name: 'Meals' })).toHaveValue(1)
    expect(fewer).toBeDisabled()

    for (let i = 0; i < 6; i++) await user.click(more)
    expect(screen.getByRole('spinbutton', { name: 'Meals' })).toHaveValue(5)
    expect(more).toBeDisabled()
  })

  it('can be cleared while typing a new number', async () => {
    const { user } = useUser(<Counter />)
    const box = screen.getByRole('spinbutton', { name: 'Meals' })

    await user.clear(box)
    expect((box as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('status')).toHaveTextContent('2')

    await user.type(box, '4')
    expect(screen.getByRole('status')).toHaveTextContent('4')
  })

  it('keeps typed numbers within its limits', async () => {
    const { user } = useUser(<Counter />)
    const box = screen.getByRole('spinbutton', { name: 'Meals' })

    await user.clear(box)
    await user.type(box, '9')

    expect(box).toHaveValue(5)
    expect(screen.getByRole('status')).toHaveTextContent('5')
  })

  it('shows its value again when left empty', async () => {
    const { user } = useUser(<Counter />)
    const box = screen.getByRole('spinbutton', { name: 'Meals' })

    await user.clear(box)
    await user.tab()

    expect(box).toHaveValue(2)
  })

  it('does not submit a form it is in', async () => {
    const onSubmit = jest.fn(event => event.preventDefault())
    const { user } = useUser(
      <form onSubmit={onSubmit}>
        <NumberIncrementor value={1} incrementLabel='More' />
      </form>,
    )

    await user.click(screen.getByRole('button', { name: 'More' }))

    expect(onSubmit).not.toHaveBeenCalled()
  })
})
