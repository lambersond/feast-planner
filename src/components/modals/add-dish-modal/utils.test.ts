import { pantryNote } from './utils'
import type { Suggestion } from '@/components/pantry-suggestions/types'

// Monday, December 28, 2026
const TODAY = '2026-12-28'

const omelette: Suggestion = {
  recipe: {
    id: 1,
    authorId: 1,
    title: 'Spinach and Feta Omelette',
    tags: [],
    sourceUrl: '',
    sourceName: '',
    imageUrl: '',
    public: false,
    prepTime: 0,
    cookTime: 0,
    totalTime: 15,
  },
  needed: 6,
  atHome: 6,
  used: 3,
  missing: [],
  soon: [],
  past: [],
}

const missing = (...names: string[]) =>
  names.map(name => ({ match: name.toLowerCase(), name, canAdd: true }))

describe('components/modals/add-dish-modal/utils', () => {
  it.each<[string, Partial<Suggestion>, string]>([
    ['everything at home', {}, 'All 6 at home'],
    [
      'the one thing it needs at home',
      { needed: 1, atHome: 1 },
      '1 of 1 at home',
    ],
    [
      'what’s missing, A to Z, as the list names it',
      {
        needed: 9,
        atHome: 7,
        missing: missing('Lemon juice', 'Dried oregano'),
      },
      '7 of 9 at home · Missing dried oregano and lemon juice',
    ],
    [
      'one thing past its date, as the pantry names it',
      { past: [{ name: 'Spinach', expiresOn: '2026-12-27' }] },
      'All 6 at home · Spinach expired yesterday',
    ],
    [
      'several past their date on one day',
      {
        past: [
          { name: 'Spinach', expiresOn: '2026-12-24' },
          { name: 'Feta', expiresOn: '2026-12-24' },
        ],
      },
      'All 6 at home · Spinach and feta expired on Dec 24',
    ],
    [
      'several past their date on different days, with what’s missing',
      {
        needed: 11,
        atHome: 8,
        missing: missing('Smoked paprika', 'Ground cumin', 'Red bell pepper'),
        past: [
          { name: 'Spinach', expiresOn: '2026-12-27' },
          { name: 'Feta', expiresOn: '2026-12-26' },
        ],
      },
      '8 of 11 at home · Missing ground cumin, red bell pepper and smoked paprika · Spinach and feta are past their date',
    ],
  ])('says %s', (_case, counted, said) => {
    expect(pantryNote({ ...omelette, ...counted }, TODAY)).toBe(said)
  })
})
