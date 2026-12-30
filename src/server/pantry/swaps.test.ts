import { swapProblem, yourSwapsView } from './swaps'
import type { KeptSwap, RecipeLine } from './types'
import type { YourSwapsView } from '@/schemas/types'

const line = (quantity: string, name: string): RecipeLine => ({
  quantity,
  name,
})

const kept = (insteadOf: string, name: string, use: string): KeptSwap => ({
  insteadOf,
  name,
  use,
})

describe('server/pantry/swaps', () => {
  describe('yourSwapsView', () => {
    it.each<[string, RecipeLine[], KeptSwap[], Partial<YourSwapsView>]>([
      [
        'each need in the recipe’s order, with what’s kept by its match made again',
        [
          line('1 lb', 'ground beef'),
          line('1', 'onion, diced'),
          line('1 can', 'black beans'),
        ],
        // Kept when the match still had its qualifier
        [kept('lean ground beef', 'Lean ground beef', 'Ground chicken')],
        {
          needs: [
            {
              match: 'ground beef',
              name: 'Ground beef',
              use: 'Ground chicken',
            },
            { match: 'onion', name: 'Onion' },
            { match: 'black bean', name: 'Black beans' },
          ],
          byLine: [[{ use: 'Ground chicken' }], [], []],
          gone: [],
        },
      ],
      [
        'one need’s swap under each of its lines, naming the need on a line that gives two',
        [
          line('3 tbsp', 'butter, for the sauce'),
          line('', 'Salt and pepper to taste'),
          line('1 tbsp', 'butter, for the pan'),
        ],
        [
          kept('butter', 'Butter', 'Margarine'),
          kept('black pepper', 'Black pepper', 'White pepper'),
        ],
        {
          byLine: [
            [{ use: 'Margarine' }],
            [{ use: 'White pepper', for: 'Black pepper' }],
            [{ use: 'Margarine' }],
          ],
          gone: [],
        },
      ],
      [
        'a swap for a need the recipe no longer has as gone, by its name then',
        [line('1 lb', 'ground chuck')],
        [kept('black bean', 'Black beans', 'Pinto beans')],
        {
          needs: [{ match: 'ground chuck', name: 'Ground chuck' }],
          byLine: [[]],
          gone: [{ name: 'Black beans', use: 'Pinto beans' }],
        },
      ],
    ])('gives %s', (_case, lines, swaps, view) => {
      expect(yourSwapsView(lines, swaps, true)).toMatchObject({
        household: true,
        ...view,
      })
    })
  })

  describe('swapProblem', () => {
    it.each([
      ['Fresh', 'ground beef', 'NOT_A_FOOD'],
      ['full-fat sour cream', 'sour cream', 'SAME_AS_RECIPE'],
      ['Sea salt', 'salt', 'SAME_AS_RECIPE'],
      ['ground turkey', 'ground beef', undefined],
    ])('finds %j in place of %j to be %s', (use, insteadOf, problem) => {
      expect(swapProblem(use, insteadOf)).toBe(problem)
    })
  })
})
