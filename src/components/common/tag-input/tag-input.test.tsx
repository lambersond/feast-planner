import { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TagInput } from './tag-input'

function Harness({
  initial = [],
  suggestions = [],
  onSubmit = jest.fn(),
}: Readonly<{
  initial?: string[]
  suggestions?: string[]
  onSubmit?: jest.Mock
}>) {
  const [tags, setTags] = useState(initial)
  return (
    <form
      onSubmit={event => {
        event.preventDefault()
        onSubmit(tags)
      }}
    >
      <TagInput
        label='Tags'
        value={tags}
        onChange={setTags}
        suggestions={suggestions}
      />
      <button type='button'>Elsewhere</button>
    </form>
  )
}

const input = () => screen.getByRole('combobox', { name: 'Tags' })

function tagsShown() {
  const list = screen.queryByRole('list', { name: 'Tags' })
  return list
    ? within(list)
        .getAllByRole('listitem')
        .map(item => item.textContent)
    : []
}

describe('components/common/tag-input', () => {
  it('adds what was typed on Enter or a comma, lowercased and once', async () => {
    render(<Harness />)

    await userEvent.type(input(), 'Dinner{Enter}soup,dinner{Enter}')

    expect(tagsShown()).toEqual(['dinner', 'soup'])
    expect(input()).toHaveValue('')
  })

  it('adds a tag past a recipe’s 20, for the form to say there are too many', async () => {
    const twenty = Array.from({ length: 20 }, (_, index) => `tag ${index}`)
    render(<Harness initial={twenty} />)

    await userEvent.type(input(), 'quick{Enter}')

    expect(tagsShown()).toEqual([...twenty, 'quick'])
  })

  it('does not submit the form on Enter', async () => {
    const onSubmit = jest.fn()
    render(<Harness onSubmit={onSubmit} />)

    await userEvent.type(input(), 'soup{Enter}{Enter}')

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('removes tags with their button or Backspace', async () => {
    render(<Harness initial={['dinner', 'soup', 'quick']} />)

    await userEvent.click(screen.getByRole('button', { name: 'Remove soup' }))
    expect(tagsShown()).toEqual(['dinner', 'quick'])

    await userEvent.type(input(), '{Backspace}')
    expect(tagsShown()).toEqual(['dinner'])
  })

  it('suggests tags that match what is typed', async () => {
    render(<Harness initial={['dinner']} suggestions={['dessert', 'dinner']} />)

    await userEvent.type(input(), 'de')
    const options = screen.getAllByRole('option')
    expect(options.map(option => option.textContent)).toEqual(['dessert'])

    await userEvent.keyboard('{ArrowDown}{Enter}')
    expect(tagsShown()).toEqual(['dinner', 'dessert'])
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('adds a suggestion when it is clicked', async () => {
    render(<Harness suggestions={['summer', 'soup']} />)

    await userEvent.click(input())
    await userEvent.click(screen.getByRole('option', { name: 'summer' }))

    expect(tagsShown()).toEqual(['summer'])
    expect(input()).toHaveFocus()
  })

  it('keeps a tag that was typed but not entered', async () => {
    render(<Harness />)

    await userEvent.type(input(), 'quick')
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))

    expect(tagsShown()).toEqual(['quick'])
  })

  it('adds each tag in a pasted list', () => {
    render(<Harness initial={['soup']} />)

    fireEvent.paste(input(), {
      clipboardData: { getData: () => 'Dinner, soup,\nquick' },
    })

    expect(tagsShown()).toEqual(['soup', 'dinner', 'quick'])
  })
})
