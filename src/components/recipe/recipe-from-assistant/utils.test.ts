/** @jest-environment node */
import { randomBytes } from 'node:crypto'
import { canReadLinks, readAssistantLink, summaryOf } from './utils'
import {
  type AssistantRecipe,
  assistantRecipeLinkSchema,
} from '@/schemas/assistant-recipe-schema'
import { unzipText, zipText } from '@/utils/zipped-text'

jest.mock('@/utils/zipped-text', () => {
  const actual = jest.requireActual('@/utils/zipped-text')
  return { ...actual, unzipText: jest.fn(actual.unzipText) }
})

const RECIPE: AssistantRecipe = {
  title: 'Crème brûlée',
  servings: 4,
  ingredients: [{ amount: '½ cup', name: 'sugar', section: 'For the top' }],
  steps: [{ text: 'Bake at 325°F.' }],
}

const dataOf = (value: unknown) => zipText(JSON.stringify(value))
const goodData = () => dataOf({ v: 1, recipe: RECIPE })

// Another base64url character in the same place
const changedAt = (data: string, index: number) =>
  data.slice(0, index) +
  (data[index] === 'A' ? 'B' : 'A') +
  data.slice(index + 1)

const ingredientRows = (count: number) =>
  Array.from({ length: count }, () => ({ quantity: '1 cup', name: 'rice' }))
const stepRows = (count: number) =>
  Array.from({ length: count }, () => ({ text: 'Stir.' }))

describe('components/recipe/recipe-from-assistant/utils', () => {
  describe('readAssistantLink', () => {
    it('reads the recipe a link holds', async () => {
      const data = await goodData()

      await expect(readAssistantLink(data)).resolves.toEqual(RECIPE)
    })

    it.each([
      ['spaces', (data: string) => `${data.slice(0, 20)} ${data.slice(20)}`],
      ['a %20', (data: string) => `${data.slice(0, 20)}%20${data.slice(20)}`],
      [
        'a line break',
        (data: string) => `${data.slice(0, 20)}\n${data.slice(20)}`,
      ],
      ['a trailing )', (data: string) => `${data})`],
      ['a stray %', (data: string) => `${data}%`],
    ])('reads a link with %s a chat app added', async (_, added) => {
      const data = await goodData()

      await expect(readAssistantLink(added(data))).resolves.toEqual(RECIPE)
    })

    it.each([
      [
        'one character changed',
        () => goodData().then(data => changedAt(data, 30)),
      ],
      ['cut short', () => goodData().then(data => data.slice(0, -12))],
      ['another version', () => dataOf({ v: 2, recipe: RECIPE })],
      ['no recipe', () => dataOf({ v: 1, recipe: { servings: '4' } })],
      ['zipped text that isn’t JSON', () => zipText('Crème brûlée')],
      ['nothing a link can hold', () => Promise.resolve(' )\n')],
    ])('reads nothing from a link %s', async (_, link) => {
      await expect(readAssistantLink(await link())).resolves.toBeUndefined()
    })

    it('reads nothing from a gzip bomb, though the recipe in it is valid', async () => {
      // 20 steps of 4,000 characters unzip to about 80 KB, over the 64 KiB
      // cap, from a few hundred characters
      const steps = Array.from({ length: 20 }, () => ({
        text: 'a'.repeat(4000),
      }))
      const bomb = { v: 1, recipe: { ...RECIPE, steps } }
      expect(assistantRecipeLinkSchema.safeParse(bomb).success).toBe(true)

      await expect(
        readAssistantLink(await dataOf(bomb)),
      ).resolves.toBeUndefined()
    })

    it('refuses a link longer than any it sends before unzipping it', async () => {
      // Random text barely zips, so it makes a link over 8,000 characters
      // that would otherwise read
      const steps = Array.from({ length: 3 }, () => ({
        text: randomBytes(2250).toString('base64'),
      }))
      const recipe = { ...RECIPE, steps }
      const data = await dataOf({ v: 1, recipe })
      expect(data.length).toBeGreaterThan(8000)

      await expect(readAssistantLink(data)).resolves.toBeUndefined()
      expect(unzipText).not.toHaveBeenCalled()
    })
  })

  describe('canReadLinks', () => {
    const { DecompressionStream } = globalThis

    afterEach(() => {
      globalThis.DecompressionStream = DecompressionStream
    })

    it('says whether the browser can unzip a link', () => {
      expect(canReadLinks()).toBe(true)

      // As in a browser without it
      Reflect.deleteProperty(globalThis, 'DecompressionStream')

      expect(canReadLinks()).toBe(false)
    })
  })

  describe('summaryOf', () => {
    it.each([
      [6, 15, 8, 'Serves 6 · 15 ingredients · 8 steps'],
      [1, 1, 1, 'Serves 1 · 1 ingredient · 1 step'],
      [0, 2, 3, '2 ingredients · 3 steps'],
    ])(
      'serves %i, with %i ingredients and %i steps: %s',
      (servings, ingredients, steps, summary) => {
        expect(
          summaryOf({
            servings,
            ingredients: ingredientRows(ingredients),
            steps: stepRows(steps),
          }),
        ).toBe(summary)
      },
    )
  })
})
