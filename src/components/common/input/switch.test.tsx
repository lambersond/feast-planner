import { render, screen } from '@test-utils'
import { Switch } from './switch'

describe('components/common/input/switch', () => {
  it('shows where keyboard focus is on its track, as its checkbox is hidden', () => {
    render(<Switch name='told' label='Tell me' />)

    const box = screen.getByRole('checkbox', { name: 'Tell me' })
    expect(box).toHaveClass('sr-only', 'peer')
    // The track comes after the checkbox, so it can follow its focus
    expect(box.nextElementSibling).toHaveClass(
      'peer-focus-visible:outline-2',
      'peer-focus-visible:outline-offset-2',
      'peer-focus-visible:outline-primary',
    )
  })
})
