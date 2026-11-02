import { render, screen } from '@testing-library/react'
import { Ingredients } from './ingredients'

const INGREDIENTS = [
  { quantity: '0.5 cup', name: 'milk' },
  { quantity: '2 tablespoons', name: 'butter, melted' },
  { quantity: '1-1.5 cups', name: 'flour', section: 'For the topping' },
  { quantity: '', name: 'Salt, to taste', section: 'For the topping' },
]

describe('components/recipe/recipe-details/ingredients', () => {
  it('shows the amounts with fractions and short units, as written otherwise', () => {
    render(<Ingredients recipe={{ ingredients: INGREDIENTS }} />)

    expect(
      screen
        .getAllByRole('listitem')
        .map(item => [...item.children].map(part => part.textContent)),
    ).toEqual([
      ['½ cup', 'milk'],
      ['2 tbsp', 'butter, melted'],
      ['1–1½ cups', 'flour'],
      ['', 'Salt, to taste'],
    ])
  })

  it('lines the amounts up in one column for every section, as wide as they need, up to 9rem', () => {
    render(<Ingredients recipe={{ ingredients: INGREDIENTS }} />)

    // One grid sets the columns, and each section's list and its rows
    // share them, so the names line up across sections
    const [first] = screen.getAllByRole('list')
    const columns = first.parentElement?.parentElement
    expect(columns).toHaveClass(
      'grid',
      'grid-cols-[fit-content(9rem)_minmax(0,1fr)]',
    )
    for (const list of screen.getAllByRole('list')) {
      expect(list.parentElement?.parentElement).toBe(columns)
      expect(list.parentElement).toHaveClass('col-span-2', 'grid-cols-subgrid')
      expect(list).toHaveClass('col-span-2', 'grid-cols-subgrid')
    }
    for (const item of screen.getAllByRole('listitem')) {
      expect(item).toHaveClass('col-span-2', 'grid-cols-subgrid')
    }
  })
})
