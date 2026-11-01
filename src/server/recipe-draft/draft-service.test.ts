/** @jest-environment node */
import * as repository from './draft-repository'
import { deleteDraft, getDraft, listDrafts, saveDraft } from './draft-service'
import { MAX_DRAFTS } from '@/constants'
import type { DraftRow } from './types'
import type { RecipeInput } from '@/schemas/recipe-schema'

jest.mock('server-only', () => ({}))
jest.mock('./draft-repository', () => ({
  findDrafts: jest.fn(),
  findDraft: jest.fn(),
  findDraftFromSource: jest.fn(),
  createDraft: jest.fn(),
  updateDraft: jest.fn(),
  deleteDraft: jest.fn(),
  deleteOldDrafts: jest.fn(),
}))

const repo = jest.mocked(repository)

const recipe = (changes: Partial<RecipeInput> = {}) =>
  ({
    title: 'Tomato Soup',
    sourceUrl: 'https://soup.example.com/tomato',
    sourceName: 'Soup Example',
    ingredients: [],
    steps: [{ text: 'Simmer.' }],
    ...changes,
  }) as RecipeInput

const row = (changes: Partial<DraftRow> = {}) => ({
  id: 9,
  sourceUrl: 'https://soup.example.com/tomato',
  recipe: recipe(),
  warnings: ['We couldn’t find the ingredients.'],
  updatedAt: new Date('2026-10-18T12:00:00Z'),
  ...changes,
})

beforeEach(() => {
  repo.findDraftFromSource.mockImplementation(async () => {})
  repo.createDraft.mockImplementation(async (_user, draft) => row(draft))
  repo.updateDraft.mockImplementation(async (id, draft) =>
    row({ id, ...draft }),
  )
})

describe('server/recipe-draft/draft-service', () => {
  it('keeps a recipe as a draft, with its warnings', async () => {
    await expect(
      saveDraft(7, recipe(), ['We couldn’t find the ingredients.']),
    ).resolves.toEqual({
      id: 9,
      title: 'Tomato Soup',
      sourceUrl: 'https://soup.example.com/tomato',
      sourceName: 'Soup Example',
      warnings: ['We couldn’t find the ingredients.'],
      updatedAt: '2026-10-18T12:00:00.000Z',
    })
    expect(repo.createDraft).toHaveBeenCalledWith(7, {
      sourceUrl: 'https://soup.example.com/tomato',
      recipe: recipe(),
      warnings: ['We couldn’t find the ingredients.'],
    })
    // Only the newest are kept
    expect(repo.deleteOldDrafts).toHaveBeenCalledWith(7, MAX_DRAFTS)
  })

  it('replaces the draft of a page drafted before', async () => {
    repo.findDraftFromSource.mockResolvedValue(row({ id: 4 }))

    await saveDraft(7, recipe({ title: 'Better Soup' }), [])

    expect(repo.findDraftFromSource).toHaveBeenCalledWith(
      7,
      'https://soup.example.com/tomato',
    )
    expect(repo.updateDraft).toHaveBeenCalledWith(4, {
      recipe: recipe({ title: 'Better Soup' }),
      warnings: [],
    })
    expect(repo.createDraft).not.toHaveBeenCalled()
  })

  it('doesn’t match drafts without a link', async () => {
    await saveDraft(7, recipe({ sourceUrl: '' }), [])

    expect(repo.findDraftFromSource).not.toHaveBeenCalled()
    expect(repo.createDraft).toHaveBeenCalled()
  })

  it('lists someone’s drafts', async () => {
    repo.findDrafts.mockResolvedValue([row(), row({ id: 10 })])

    const drafts = await listDrafts(7)

    expect(repo.findDrafts).toHaveBeenCalledWith(7)
    expect(drafts.map(({ id }) => id)).toEqual([9, 10])
  })

  it('opens a draft like an import, only for its owner', async () => {
    repo.findDraft.mockResolvedValue(row())
    await expect(getDraft(7, 9)).resolves.toEqual({
      id: 9,
      recipe: recipe(),
      warnings: ['We couldn’t find the ingredients.'],
      found: true,
    })
    expect(repo.findDraft).toHaveBeenCalledWith(7, 9)

    repo.findDraft.mockImplementation(async () => {})
    await expect(getDraft(8, 9)).resolves.toBeUndefined()
  })

  it('deletes a draft for its owner', async () => {
    repo.deleteDraft.mockResolvedValue(true)

    await expect(deleteDraft(7, 9)).resolves.toBe(true)
    expect(repo.deleteDraft).toHaveBeenCalledWith(7, 9)
  })
})
