import { render, screen } from '@testing-library/react'
import Actions from './actions'

const openModal = jest.fn()
jest.mock('@/hooks/use-modals', () => ({ useModals: () => ({ openModal }) }))

afterEach(() => jest.restoreAllMocks())

describe('components/responsive-app-bar/sections/actions', () => {
  it('can’t add a recipe offline, saying why', () => {
    jest.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)

    render(<Actions />)

    const add = screen.getByRole('button', { name: 'Add recipe' })
    expect(add).toBeDisabled()
    expect(add).toHaveAccessibleDescription(
      'You’re offline. Try again once you’re connected.',
    )
  })
})
