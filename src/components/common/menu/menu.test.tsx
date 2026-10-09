import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Menu } from './menu'

function renderMenu() {
  const onAccount = jest.fn()
  const onLogout = jest.fn()
  render(
    <>
      <Menu
        label='Account'
        trigger='Me'
        items={[
          { key: 'account', label: 'My account', onSelect: onAccount },
          { key: 'logout', label: 'Log out', onSelect: onLogout },
        ]}
      />
      <button type='button'>Elsewhere</button>
    </>,
  )
  return {
    onAccount,
    onLogout,
    trigger: screen.getByRole('button', { name: 'Account' }),
  }
}

describe('components/common/menu', () => {
  it('opens on the first item and moves with the arrow keys', async () => {
    const { trigger } = renderMenu()

    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menuitem', { name: 'My account' })).toHaveFocus()

    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Log out' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'My account' })).toHaveFocus()
    await userEvent.keyboard('{End}')
    expect(screen.getByRole('menuitem', { name: 'Log out' })).toHaveFocus()
  })

  it('closes on Escape and returns focus to its button', async () => {
    const { trigger } = renderMenu()

    await userEvent.click(trigger)
    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('runs the chosen item and returns focus to its button', async () => {
    const { trigger, onLogout } = renderMenu()

    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }))

    expect(onLogout).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('closes when clicking elsewhere', async () => {
    const { trigger } = renderMenu()

    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))

    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})
