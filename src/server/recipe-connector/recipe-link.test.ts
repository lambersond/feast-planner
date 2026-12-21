/** @jest-environment node */
import { recipeLinkFor } from './recipe-link'
import { unzipText } from '@/utils/zipped-text'

const PREFIX = 'https://www.feastplanner.app/from-assistant#r='

describe('server/recipe-connector/recipe-link', () => {
  it('zips the recipe into the link’s hash', async () => {
    const recipe = {
      title: 'Crème brûlée',
      servings: 4,
      ingredients: [{ amount: '½ cup', name: 'sugar' }],
      steps: [{ text: 'Bake at 325°F.' }],
    }

    const link = await recipeLinkFor(recipe)

    expect(link.startsWith(PREFIX)).toBe(true)
    const data = link.slice(PREFIX.length)
    await expect(unzipText(data, 65_536).then(JSON.parse)).resolves.toEqual({
      v: 1,
      recipe,
    })
  })
})
