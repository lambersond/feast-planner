import { render, screen, useUser } from '@test-utils'
import { Select } from './select'

describe('components/common/select', () => {
  it('is named by its label', () => {
    render(
      <Select name='day' label='Day'>
        <option value='mon'>Monday</option>
      </Select>,
    )

    expect(screen.getByRole('combobox', { name: 'Day' })).toHaveValue('mon')
  })

  it('reports the chosen option', async () => {
    const onChange = jest.fn()
    const { user } = useUser(
      <Select
        aria-label='Meal'
        value='lunch'
        onChange={event => onChange(event.target.value)}
      >
        <option value='lunch'>Lunch</option>
        <option value='dinner'>Dinner</option>
      </Select>,
    )

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Meal' }),
      'Dinner',
    )

    expect(onChange).toHaveBeenCalledWith('dinner')
  })
})
