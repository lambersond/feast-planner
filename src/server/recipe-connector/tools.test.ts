/** @jest-environment node */
import { randomBytes } from 'node:crypto'
import {
  cancelledText,
  declinedText,
  linkText,
  NOT_SENT_TOO_LONG,
  OPENED,
} from './messages'
import { recipeLinkFor } from './recipe-link'
import { checkRecipeResult, sendRecipeResult } from './tools'
import type { ToolRequest } from './types'
import type { AssistantRecipe } from '@/schemas/assistant-recipe-schema'
import type {
  CallToolResult,
  InputRequiredResult,
} from '@modelcontextprotocol/server'

// The real link, unless a test needs one of an exact length
jest.mock('./recipe-link', () => {
  const actual = jest.requireActual('./recipe-link')
  return { recipeLinkFor: jest.fn(actual.recipeLinkFor) }
})

const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})

const PREFIX = 'https://www.feastplanner.app/from-assistant#r='

const recipe: AssistantRecipe = {
  title: 'Chili',
  servings: 6,
  ingredients: [{ amount: '1 can', name: 'beans' }],
  steps: [{ text: 'Simmer for an hour.' }],
}

// Steps of random text, which barely zips: one makes a link of about 4,100
// characters, three one of about 12,000
const randomSteps = (count: number) =>
  Array.from({ length: count }, () => ({
    text: randomBytes(3000).toString('base64'),
  }))

const withCard: ToolRequest = {
  envelope: {
    'io.modelcontextprotocol/clientCapabilities': { elicitation: { url: {} } },
    'io.modelcontextprotocol/clientInfo': { name: 'claude-ai', version: '1' },
  },
}

const textOf = (result: CallToolResult | InputRequiredResult) => {
  const [block] = (result as CallToolResult).content
  return block.type === 'text' ? block.text : ''
}

// The outcome the last call line logged
const loggedOutcome = () =>
  JSON.parse(warn.mock.calls.at(-1)?.[1] as string).outcome

async function linkFor(request: ToolRequest) {
  const text = textOf(await sendRecipeResult(recipe, 'legacy', request))
  return text.split('\n\n', 2)[1]
}

describe('server/recipe-connector/tools', () => {
  describe('check_recipe', () => {
    it('says what an incomplete recipe needs, without an error', () => {
      const result = checkRecipeResult(
        { ...recipe, servings: undefined },
        'modern',
        {},
      )

      expect(result.isError).toBeFalsy()
      expect(textOf(result)).toMatch(/^Not complete yet\. .*\n- No servings\./)
      expect(loggedOutcome()).toBe('incomplete')
    })

    it('says a complete recipe is complete', () => {
      const result = checkRecipeResult(recipe, 'modern', {})

      expect(textOf(result)).toMatch(
        /^Complete: Feast Planner can take this recipe\./,
      )
      expect(loggedOutcome()).toBe('complete')
    })
  })

  describe('send_to_feast_planner', () => {
    it('refuses a recipe with a gap, as an error', async () => {
      const result = await sendRecipeResult(
        { ...recipe, steps: [] },
        'modern',
        withCard,
      )

      expect(result).toMatchObject({ isError: true })
      expect(textOf(result)).toMatch(
        /^Not sent: the recipe isn't complete\..*\n- No steps\./,
      )
    })

    it('refuses a recipe too long for any link, as an error', async () => {
      const result = await sendRecipeResult(
        { ...recipe, steps: randomSteps(3) },
        'modern',
        withCard,
      )

      expect(result).toMatchObject({ isError: true })
      expect(textOf(result)).toMatch(
        /^Not sent: This recipe is too long to fit in a link\./,
      )
      expect(loggedOutcome()).toBe('too-long')
    })

    it('asks Claude to show a card that opens the link', async () => {
      const result = await sendRecipeResult(recipe, 'modern', withCard)

      expect(result).toMatchObject({
        resultType: 'input_required',
        inputRequests: {
          open: {
            method: 'elicitation/create',
            params: {
              mode: 'url',
              message:
                'Open your recipe in Feast Planner to check it and save it.',
              url: expect.stringMatching(
                /^https:\/\/www\.feastplanner\.app\/from-assistant#r=/,
              ),
            },
          },
        },
      })
      expect(loggedOutcome()).toBe('card')
    })

    it('shows a link too long to copy on a card, and only there', async () => {
      const long = { ...recipe, steps: randomSteps(1) }

      const card = await sendRecipeResult(long, 'modern', withCard)
      const text = await sendRecipeResult(long, 'modern', {})

      expect(card).toMatchObject({ resultType: 'input_required' })
      expect(text).toMatchObject({ isError: false })
      expect(textOf(text)).toMatch(
        /^This recipe is too long to fit in a link\./,
      )
    })

    it.each([
      [8000, { resultType: 'input_required' }, 'card'],
      [
        8001,
        { isError: true, content: [{ type: 'text', text: NOT_SENT_TOO_LONG }] },
        'too-long',
      ],
    ])(
      'shows a link of %i characters on a card, or refuses it',
      async (length, expected, outcome) => {
        jest
          .mocked(recipeLinkFor)
          .mockResolvedValueOnce(
            `${PREFIX}${'A'.repeat(length - PREFIX.length)}`,
          )

        const result = await sendRecipeResult(recipe, 'modern', withCard)

        expect(result).toMatchObject(expected)
        expect(loggedOutcome()).toBe(outcome)
      },
    )

    it('gives a link to copy where no card can be shown', async () => {
      const link = await linkFor({})

      expect(link.startsWith(PREFIX)).toBe(true)
      for (const [era, request] of [
        ['modern', {}],
        ['legacy', withCard],
      ] as const) {
        const result = await sendRecipeResult(recipe, era, request)

        expect(result).toEqual({
          content: [{ type: 'text', text: linkText(link) }],
          isError: false,
        })
      }
      expect(loggedOutcome()).toBe('text')
    })

    it.each([
      ['accept', () => OPENED, 'opened'],
      ['decline', declinedText, 'declined'],
      ['cancel', cancelledText, 'cancelled'],
    ])('answers the card’s %s', async (action, textFor, outcome) => {
      const link = await linkFor({})

      const result = await sendRecipeResult(recipe, 'modern', {
        ...withCard,
        inputResponses: { open: { action } },
      })

      expect(result).toEqual({
        content: [{ type: 'text', text: textFor(link) }],
        isError: false,
      })
      expect(loggedOutcome()).toBe(outcome)
    })

    it.each<[string, ToolRequest]>([
      ['dropped', { inputResponses: {}, droppedInputResponseKeys: ['open'] }],
      ['kept but can’t read', { inputResponses: { open: {} } }],
    ])(
      'gives the link, never a second card, for an answer the SDK %s',
      async (_, answered) => {
        const link = await linkFor({})

        const result = await sendRecipeResult(recipe, 'modern', {
          ...withCard,
          ...answered,
        })

        expect(textOf(result)).toBe(linkText(link))
        expect(loggedOutcome()).toBe('dropped')
      },
    )

    it('logs counts and key names, never the recipe', async () => {
      await sendRecipeResult(recipe, 'modern', {
        ...withCard,
        _meta: { 'openai/userLocation': { city: 'Springfield' } },
      })

      const [, line] = warn.mock.calls.at(-1) ?? []
      expect(JSON.parse(line as string)).toEqual({
        line: 'call',
        tool: 'send_to_feast_planner',
        era: 'modern',
        client: 'claude-ai',
        outcome: 'card',
        codes: [],
        ingredients: 1,
        steps: 1,
        linkChars: expect.any(Number),
        metaKeys: ['openai/userLocation'],
      })
      expect(line).not.toMatch(/Chili|beans|Simmer|Springfield/)
    })
  })
})
