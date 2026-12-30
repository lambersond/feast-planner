import { askKey, ideaDetail, ideaName, ideasCount, ideasSaid } from './utils'
import type { ShownIdeas } from './types'
import type { SwapIdea } from '@/schemas/types'

const TURKEY: SwapIdea = {
  line: 0,
  use: 'Ground turkey',
  reason: 'less-saturated-fat',
  how: 'same-amount',
  insteadOf: 'ground beef',
}

// An answer shown, for the whole recipe or one line, with these ideas
const shown = (ideas: SwapIdea[], line?: number): ShownIdeas => ({
  goal: 'healthier',
  line,
  ideas,
  cut: false,
})

describe('components/recipe/swap-ideas/utils', () => {
  it.each<[string, () => string, string]>([
    [
      'what makes an idea healthier and how much to use',
      () => ideaDetail(TURKEY),
      'Less saturated fat · Use the same amount.',
    ],
    [
      'only how much to use, as other options say',
      () => ideaDetail({ line: 0, use: 'Lentils', how: 'a-little-more' }),
      'Use a little more.',
    ],
    [
      'nothing for an idea that says neither',
      () => ideaDetail({ line: 0, use: 'Lentils' }),
      '',
    ],
    [
      'an idea with its line, mid-sentence',
      () => ideaName(TURKEY, 'Ground beef'),
      'Ground turkey for ground beef',
    ],
    ['an idea alone without one', () => ideaName(TURKEY), 'Ground turkey'],
    [
      'one answer’s key for the whole recipe',
      () => askKey('healthier'),
      'healthier:whole',
    ],
    ['another for a line', () => askKey('healthier', 0), 'healthier:0'],
    ['another for the other goal', () => askKey('other', 0), 'other:0'],
    ['one idea', () => ideasCount(1), '1 swap idea'],
    ['several ideas', () => ideasCount(3), '3 swap ideas'],
    [
      'that it’s asking',
      () => ideasSaid(true, shown([TURKEY])),
      'Finding swap ideas…',
    ],
    ['nothing before an ask', () => ideasSaid(false), ''],
    [
      'how many ideas the answer has',
      () => ideasSaid(false, shown([TURKEY])),
      '1 swap idea',
    ],
    [
      'that the recipe has none',
      () => ideasSaid(false, shown([])),
      'No swap ideas for this recipe.',
    ],
    [
      'that the line asked about has none',
      () => ideasSaid(false, shown([], 2)),
      'No swap ideas for this ingredient.',
    ],
  ])('gives %s', (_case, said, expected) => {
    expect(said()).toBe(expected)
  })
})
