import { groupBySection } from './group-by-section'

describe('components/recipe/recipe-details/group-by-section', () => {
  it('groups consecutive items by section, keeping order', () => {
    const items = [
      { text: 'a' },
      { text: 'b', section: 'Sauce' },
      { text: 'c', section: 'Sauce' },
      { text: 'd', section: '' },
      { text: 'e', section: 'Sauce' },
    ]

    expect(groupBySection(items)).toEqual([
      { section: undefined, items: [items[0]] },
      { section: 'Sauce', items: [items[1], items[2]] },
      { section: undefined, items: [items[3]] },
      { section: 'Sauce', items: [items[4]] },
    ])
  })

  it('returns no groups for no items', () => {
    expect(groupBySection([])).toEqual([])
  })
})
