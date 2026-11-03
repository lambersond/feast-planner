import { relabelChoices } from './relabel-choices'
import type { RelabelData } from '@/schemas/recipe-schema'

type Lists = { tags: string[]; exclude: string[] }

describe('utils/relabel-choices', () => {
  it.each<[string, Lists, RelabelData, Lists]>([
    [
      'renames a chosen tag where it was, as tags are kept',
      { tags: ['quick', 'main-dish'], exclude: ['spicy'] },
      { from: ['main-dish'], to: ' Dinner' },
      { tags: ['quick', 'dinner'], exclude: ['spicy'] },
    ],
    [
      'renames a skipped tag where it was',
      { tags: ['quick'], exclude: ['hot', 'nuts'] },
      { from: ['hot'], to: 'spicy' },
      { tags: ['quick'], exclude: ['spicy', 'nuts'] },
    ],
    [
      'merges into a tag already chosen, once',
      { tags: ['main dish', 'quick', 'main-dish'], exclude: [] },
      { from: ['main-dish'], to: 'main dish' },
      { tags: ['main dish', 'quick'], exclude: [] },
    ],
    [
      'only skips a tag that ends up both chosen and skipped',
      { tags: ['supper', 'quick'], exclude: ['dinner'] },
      { from: ['supper'], to: 'dinner' },
      { tags: ['quick'], exclude: ['dinner'] },
    ],
    [
      'drops removed tags from both lists',
      { tags: ['quick', 'soup'], exclude: ['easy'] },
      { from: ['quick', 'easy'] },
      { tags: ['soup'], exclude: [] },
    ],
  ])('%s', (_, lists, change, expected) => {
    expect(relabelChoices({ ...lists, match: 'any' }, change, [])).toEqual(
      expected,
    )
  })

  // Recipes saved from others keep `nuts` and `main-dish`, and the person's
  // own changed
  it.each<[string, Lists & { match: 'any' | 'all' }, RelabelData, Lists]>([
    [
      'keeps skipping a renamed label some recipes keep, and skips the new one too',
      { tags: [], match: 'any', exclude: ['nuts', 'spicy'] },
      { from: ['nuts'], to: 'contains nuts' },
      { tags: [], exclude: ['nuts', 'spicy', 'contains nuts'] },
    ],
    [
      'keeps skipping a removed label some recipes keep',
      { tags: [], match: 'any', exclude: ['nuts'] },
      { from: ['nuts'] },
      { tags: [], exclude: ['nuts'] },
    ],
    [
      'chooses the new label beside one some recipes keep, when any will do',
      { tags: ['main-dish', 'soup'], match: 'any', exclude: [] },
      { from: ['main-dish', 'mains'], to: 'main dish' },
      { tags: ['main-dish', 'soup', 'main dish'], exclude: [] },
    ],
    [
      'leaves a chosen label some recipes keep when all must match',
      { tags: ['main-dish', 'soup'], match: 'all', exclude: [] },
      { from: ['main-dish'], to: 'main dish' },
      { tags: ['main-dish', 'soup'], exclude: [] },
    ],
    [
      'renames the labels no recipe keeps',
      { tags: ['mains', 'soup'], match: 'all', exclude: [] },
      { from: ['main-dish', 'mains'], to: 'main dish' },
      { tags: ['main dish', 'soup'], exclude: [] },
    ],
  ])('%s', (_, lists, change, expected) => {
    expect(relabelChoices(lists, change, ['nuts', 'main-dish'])).toEqual(
      expected,
    )
  })

  it('leaves lists without the labels as they were', () => {
    const lists = { tags: ['soup'], match: 'any' as const, exclude: ['spicy'] }

    const relabeled = relabelChoices(
      lists,
      { from: ['dinner'], to: 'supper' },
      [],
    )

    expect(relabeled.tags).toBe(lists.tags)
    expect(relabeled.exclude).toBe(lists.exclude)
  })
})
