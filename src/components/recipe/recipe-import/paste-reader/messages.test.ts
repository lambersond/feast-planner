import {
  choiceQuestion,
  combinedChoiceLabel,
  missingAmountsWords,
  namesList,
  noticeWords,
  problemWords,
  toImported,
  untitledChoiceLabel,
  warningText,
} from './messages'
import { SPLIT_WARNING } from '@/constants'
import type {
  PasteProblemCode,
  PasteWarning,
  PasteWarningCode,
  RecipeReading,
} from './types'
import type { RecipePart } from '../../utils/types'
import type { ReadFrom } from '../types'

const IN_FORMAT = ' in the Feast Planner format from my first message'

describe('problemWords', () => {
  it.each([
    [
      false,
      'Please write out the whole recipe now, with the ingredients and the steps.',
    ],
    [
      true,
      `Please write out the whole recipe now${IN_FORMAT}, with the ingredients and the steps.`,
    ],
  ])('words the note, in the format: %p', (usedFormat, note) => {
    expect(problemWords('no-recipe', usedFormat)).toEqual({
      title: 'This doesn’t look like a recipe.',
      body: 'Copy your assistant’s answer that has the ingredients and steps. If it hasn’t written the recipe out yet, ask it to.',
      note,
      offersPrompt: !usedFormat,
    })
  })

  it.each<[PasteProblemCode, boolean, boolean]>([
    ['too-long', false, false],
    ['chat-link', false, false],
    ['still-asking', false, true],
    ['pasted-prompt', false, false],
    ['line-too-long', true, false],
    ['no-ingredients', true, true],
    ['no-steps', true, true],
    ['too-many-ingredients', false, false],
    ['too-many-steps', false, false],
  ])(
    'words %s, with a note: %p, offering the prompt: %p',
    (code, note, prompt) => {
      const words = problemWords(code, false)

      expect(words.title).toMatch(/\.$/)
      expect(words.note !== undefined).toBe(note)
      expect(words.offersPrompt).toBe(prompt)
      expect(problemWords(code, true).offersPrompt).toBe(false)
    },
  )
})

describe('missingAmountsWords', () => {
  it.each([
    [['salt'], 'salt needs an amount'],
    [['salt', 'olive oil'], 'salt and olive oil need an amount'],
    [
      [
        'salt',
        'cilantro',
        'soy sauce',
        'ginger',
        'lime',
        'mint',
        'basil',
        'chili',
      ],
      'salt, cilantro, soy sauce, ginger, lime, and 3 more need an amount',
    ],
  ])('says %p %s', (names, start) => {
    expect(missingAmountsWords(names, false).body).toBe(
      `${start}, like “1 tsp”, “a pinch” or “to taste”.`,
    )
  })

  it('names every ingredient in the note', () => {
    const names = ['a', 'b', 'c', 'd', 'e', 'f']

    expect(missingAmountsWords(names, true)).toMatchObject({
      title: 'Some ingredients have no amount',
      note: `Please add an amount for: a, b, c, d, e, f. If there’s no set amount, write "to taste", "as needed" or "a pinch". Then send the whole recipe again${IN_FORMAT}.`,
    })
  })
})

describe('warningText', () => {
  it.each<[PasteWarning, string]>([
    [
      { code: 'missing-amounts', names: ['salt', 'olive oil'] },
      'Add an amount for salt and olive oil. “To taste”, “a pinch” or “as needed” is fine.',
    ],
    [
      { code: 'several-versions', count: 3 },
      'What you pasted had 3 versions of this recipe, so Feast Planner read the latest one.',
    ],
    [
      { code: 'guessed-title', title: 'Chicken Stir-Fry' },
      'Feast Planner guessed the recipe’s name, “Chicken Stir-Fry”. Check it.',
    ],
    [
      { code: 'still-missing', names: ['pan size', 'baking time'] },
      'Your assistant noted these are still missing: pan size and baking time.',
    ],
    [
      { code: 'not-given', names: ['servings'] },
      'Your assistant didn’t say how many it serves. Add them if you know them.',
    ],
    [
      { code: 'not-given', names: ['times'] },
      'Your assistant didn’t give any times. Add them if you know them.',
    ],
    [
      { code: 'not-given', names: ['servings', 'times'] },
      'Your assistant didn’t give the servings or any times. Add them if you know them.',
    ],
    [{ code: 'split-paragraph' }, SPLIT_WARNING],
  ])('words %p', (warning, text) => {
    expect(warningText(warning)).toBe(text)
  })

  it('words each warning differently', () => {
    const codes: PasteWarningCode[] = [
      'missing-amounts',
      'several-versions',
      'other-units',
      'guessed-title',
      'no-title',
      'still-missing',
      'not-given',
      'oven',
      'split-paragraph',
      'one-long-step',
      'flat',
      'notes-in-description',
      'dropped-text',
    ]
    const texts = codes.map(code =>
      warningText({ code, names: ['servings'], count: 2, title: 'Soup' }),
    )

    expect(new Set(texts).size).toBe(codes.length)
  })
})

const readingWith = (warnings: PasteWarning[], missingAmounts: string[]) =>
  ({
    kind: 'recipe',
    recipe: { title: 'Soup' },
    warnings,
    missingAmounts,
    usedFormat: false,
  }) as RecipeReading

describe('toImported', () => {
  it('words the warnings, missing amounts first', () => {
    expect(toImported(readingWith([{ code: 'flat' }], ['salt']))).toEqual({
      recipe: { title: 'Soup' },
      warnings: [
        {
          part: 'ingredients',
          text: warningText({ code: 'missing-amounts', names: ['salt'] }),
        },
        { part: 'details', text: warningText({ code: 'flat' }) },
      ],
      found: true,
      readFrom: 'text',
    })
  })

  it.each<[string, boolean, ReadFrom, string[]]>([
    ['in our format', true, 'assistant', ['ai drafted', 'soup']],
    ['in any other text', false, 'text', ['soup']],
  ])(
    'labels "ai drafted" only a recipe %s, and says what it was read from',
    (_, usedFormat, readFrom, tags) => {
      const reading = {
        ...readingWith([], []),
        recipe: { title: 'Soup', tags: ['soup'] },
        usedFormat,
      } as RecipeReading

      expect(toImported(reading)).toMatchObject({ readFrom, recipe: { tags } })
    },
  )

  it.each<[PasteWarningCode[], RecipePart]>([
    [['missing-amounts', 'other-units'], 'ingredients'],
    [['oven', 'split-paragraph', 'one-long-step'], 'steps'],
    [
      [
        'several-versions',
        'guessed-title',
        'no-title',
        'still-missing',
        'not-given',
        'flat',
        'notes-in-description',
        'dropped-text',
      ],
      'details',
    ],
  ])('puts the warnings %p on the %s', (codes, part) => {
    const warnings = codes.map(code => ({ code, names: ['servings'] }))

    expect(
      toImported(readingWith(warnings, [])).warnings.map(
        warning => warning.part,
      ),
    ).toEqual(codes.map(() => part))
  })
})

describe('choices and notices', () => {
  it.each([
    [2, 'Both, as one recipe'],
    [3, 'All 3, as one recipe'],
  ])('labels the choice of all %p', (count, label) => {
    expect(combinedChoiceLabel(count)).toBe(label)
  })

  it('asks which recipe, and labels one without a title', () => {
    expect(choiceQuestion(2)).toBe(
      'What you pasted has 2 recipes. Which one do you want?',
    )
    expect(untitledChoiceLabel(2)).toBe('Recipe 2')
  })

  it.each([
    [
      'chat-link',
      {
        title: 'That’s a link to the chat, not the recipe.',
        body: 'Open the chat, copy your assistant’s answer with the recipe in it, and paste that here.',
      },
    ],
    [
      'pasted-in-link',
      {
        body: 'That looks like a recipe, not a link. Paste it in this box instead.',
      },
    ],
  ] as const)('words the %s notice', (notice, words) => {
    expect(noticeWords(notice)).toEqual(words)
  })

  it('counts names past 5', () => {
    expect(namesList(['a', 'b', 'c', 'd', 'e', 'f'])).toBe(
      'a, b, c, d, e, and 1 more',
    )
  })
})
