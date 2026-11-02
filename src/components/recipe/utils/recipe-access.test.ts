import { canShare, whyPrivate } from './recipe-access'

describe('components/recipe/utils/recipe-access', () => {
  it.each([
    [
      'their own private recipe',
      { editAs: 'maker' as const, public: false },
      false,
      true,
    ],
    [
      'a public recipe they saved',
      { public: true, editAs: undefined },
      true,
      true,
    ],
    [
      'a recipe someone in their household made',
      { editAs: 'member' as const, addedBy: 'Sam', public: false },
      true,
      false,
    ],
    [
      'a public recipe someone in their household saved',
      { public: true, addedBy: 'Sam' },
      true,
      false,
    ],
    [
      'someone else’s public recipe they haven’t saved',
      { public: true },
      false,
      false,
    ],
  ])('says whether they can share %s', (_, recipe, inLibrary, expected) => {
    expect(canShare(recipe, inLibrary)).toBe(expected)
  })

  it.each([
    [
      'a copy someone shared',
      { sharedBy: 'Sam', imported: true },
      'Locked because it’s a copy someone shared with you, so it stays private.',
    ],
    [
      'a recipe imported from a site',
      { imported: true },
      'Locked because it was imported from another site, so it stays private.',
    ],
    ['a recipe of their own', { imported: false, sourceUrl: '' }, undefined],
  ])('tells the maker of %s why it stays private', (_, recipe, expected) => {
    expect(whyPrivate(recipe)).toBe(expected)
  })
})
