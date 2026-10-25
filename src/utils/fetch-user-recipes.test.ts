import { fetchUserRecipes } from './fetch-user-recipes'

const answer = (body: unknown, status = 200) =>
  jest.fn().mockResolvedValue({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

describe('utils/fetch-user-recipes', () => {
  it('gives the library, saying whose another member’s recipe is', async () => {
    const recipes = [
      { id: 1, title: 'Tomato Soup' },
      { id: 2, title: 'Lasagna', addedBy: 'Sam' },
    ]
    globalThis.fetch = answer({ name: 'Alex', recipes })

    await expect(fetchUserRecipes()).resolves.toEqual(recipes)
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/user',
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    )
  })

  it('gives none when there are none', async () => {
    globalThis.fetch = answer({ name: 'Alex' })

    await expect(fetchUserRecipes()).resolves.toEqual([])
  })

  it('fails when the library can’t be loaded', async () => {
    globalThis.fetch = answer({ error: 'OOPS' }, 500)

    await expect(fetchUserRecipes()).rejects.toThrow(
      'Recipes failed to load: 500',
    )
  })
})
