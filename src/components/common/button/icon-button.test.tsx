import { render, screen, useUser } from '@test-utils'
import { Pencil } from 'lucide-react'
import { IconButton } from './icon-button'

describe('components/common/button/icon-button', () => {
  it('is named by its label, or its tooltip without one', () => {
    render(
      <>
        <IconButton icon={Pencil} label='Edit Tomato Soup' tooltip='Edit' />
        <IconButton icon={Pencil} tooltip='Rename' />
      </>,
    )

    expect(
      screen.getByRole('button', { name: 'Edit Tomato Soup' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rename' })).toBeInTheDocument()
  })

  it('never submits the form it is in', async () => {
    const onSubmit = jest.fn(event => event.preventDefault())
    const onClick = jest.fn()
    const { user } = useUser(
      <form onSubmit={onSubmit}>
        <IconButton icon={Pencil} label='Edit' onClick={onClick} />
      </form>,
    )

    await user.click(screen.getByRole('button', { name: 'Edit' }))

    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('can be disabled', async () => {
    const onClick = jest.fn()
    const { user } = useUser(
      <IconButton icon={Pencil} label='Edit' onClick={onClick} disabled />,
    )

    await user.click(screen.getByRole('button', { name: 'Edit' }))

    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled()
    expect(onClick).not.toHaveBeenCalled()
  })
})
