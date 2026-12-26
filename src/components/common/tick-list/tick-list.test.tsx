import { render, screen } from '@testing-library/react'
import { TickList } from './tick-list'

describe('components/common/tick-list', () => {
  // As for something read that may be wrong: the note is read after the
  // name, not as part of it
  it('names each checkbox by its label, described by its note', () => {
    render(
      <TickList
        label='Found'
        rows={[
          { id: 'milk', label: 'Milk' },
          { id: 'gv', label: 'GV WHL MLK', note: 'Not sure what this is.' },
        ]}
        ticked={['gv']}
        onToggle={jest.fn()}
      />,
    )

    const list = screen.getByRole('list', { name: 'Found' })
    expect(list).toContainElement(
      screen.getByRole('checkbox', { name: 'Milk' }),
    )
    expect(screen.getByRole('checkbox', { name: 'Milk' })).not.toBeChecked()
    const unsure = screen.getByRole('checkbox', { name: 'GV WHL MLK' })
    expect(unsure).toBeChecked()
    expect(unsure).toHaveAccessibleDescription('Not sure what this is.')
  })
})
