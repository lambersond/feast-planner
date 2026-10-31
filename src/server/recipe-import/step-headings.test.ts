/** @jest-environment node */
import { fitText } from './page-text'
import { headingsFromText } from './step-headings'
import type { ExtractedStep } from './types'

const stepsOf = (...texts: string[]): ExtractedStep[] =>
  texts.map(text => ({ text }))

const sectionsOf = (steps: ExtractedStep[]) => steps.map(step => step.section)

const textOf = (...lines: string[]) => lines.join('\n')

// A made-up curry with two ways to cook it, each with the same first and
// last step, as its markup gives them: one list, without sections
const CURRY = stepsOf(
  'Roast the squash until soft, about 20 minutes',
  'Fry the onion and spices in a large pan',
  'Simmer with the coconut milk for 30 minutes',
  'Serve with rice',
  'Roast the squash until soft, about 20 minutes',
  'Fry the onion and spices on the Sauté setting',
  'Pressure cook on high for 8 minutes',
  'Serve with rice',
)
const [ROAST, FRY, SIMMER, SERVE, , SAUTE, PRESSURE] = CURRY.map(
  step => step.text,
)

// Its page's text, with the card's heading above each way to cook it
const CURRY_CARD = textOf(
  'Squash Curry',
  'Ingredients',
  '1 butternut squash',
  '1 can coconut milk',
  'Instructions',
  'Stove Top:',
  ROAST,
  FRY,
  SIMMER,
  SERVE,
  'Instant Pot:',
  ROAST,
  SAUTE,
  PRESSURE,
  SERVE,
  'Notes',
  'Keeps for three days in the fridge.',
)

const BY_METHOD = [
  ...Array.from({ length: 4 }, () => 'Stove Top'),
  ...Array.from({ length: 4 }, () => 'Instant Pot'),
]

// Four steps, with "Stove Top:" above them and `between` after the third,
// with "Instant Pot:" before the fourth
const fourSteps = stepsOf(ROAST, FRY, SIMMER, SERVE)
const withBetween = (...between: string[]) =>
  textOf(
    'Instructions',
    'Stove Top:',
    ROAST,
    FRY,
    ...between,
    SIMMER,
    'Instant Pot:',
    SERVE,
  )

// Steps numbered in words, as "Step number one of the method"
const NUMBERS = `one two three four five six seven eight nine ten eleven twelve
  thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty`.split(
  /\s+/,
)
const numberedSteps = (count: number) =>
  NUMBERS.slice(0, count).map(number => `Step number ${number} of the method`)
const TEN = numberedSteps(10)
const TWENTY = numberedSteps(20)

// Ten steps, the first five under one heading and the rest another
const tenOnPage = (shown: string[]) =>
  textOf('Stove Top:', ...shown.slice(0, 5), 'Instant Pot:', ...shown.slice(5))

// Steps, the first half under one heading and the rest another, on a page
// that leaves out those at `hidden`
const halvesOnPage = (texts: string[], hidden: number[]) =>
  textOf(
    ...texts.flatMap((text, index) => [
      ...(index === 0 ? ['Stove Top:'] : []),
      ...(index === texts.length / 2 ? ['Instant Pot:'] : []),
      ...(hidden.includes(index) ? [] : [text]),
    ]),
  )
const HALVES = (count: number) => [
  ...Array.from({ length: count / 2 }, () => 'Stove Top'),
  ...Array.from({ length: count / 2 }, () => 'Instant Pot'),
]

describe('server/recipe-import/step-headings', () => {
  describe('headingsFromText', () => {
    it('puts each way to cook’s steps in the section the card shows above them', () => {
      expect(sectionsOf(headingsFromText(CURRY, CURRY_CARD))).toEqual(BY_METHOD)
    })

    it('keeps the steps’ text, and anything else they have', () => {
      const steps = CURRY.map((step, id) => ({ ...step, id }))

      expect(headingsFromText(steps, CURRY_CARD)).toEqual(
        steps.map((step, index) => ({ ...step, section: BY_METHOD[index] })),
      )
    })

    describe('finding the steps', () => {
      it('finds a step the recipe repeats in its own place, after the step before it', () => {
        const steps = stepsOf(ROAST, FRY, ROAST, SAUTE)
        const text = textOf('First:', ROAST, FRY, 'Second:', ROAST, SAUTE)

        expect(sectionsOf(headingsFromText(steps, text))).toEqual([
          'First',
          'First',
          'Second',
          'Second',
        ])
      })

      it('finds steps with other spaces, in other case and with or without a full stop', () => {
        const steps = stepsOf(
          'Roast the squash  until soft.',
          'Fry the ONION and spices in a large pan',
          'Simmer with the coconut milk for 30 minutes.',
          'Serve with\u00A0rice',
        )
        const text = textOf(
          'Stove Top:',
          'Roast the\u00A0squash until soft',
          'Fry the onion and spices  in a large pan.',
          'Instant Pot:',
          '\tsimmer with the coconut milk for 30 minutes.',
          'Serve with rice.',
        )

        expect(sectionsOf(headingsFromText(steps, text))).toEqual([
          'Stove Top',
          'Stove Top',
          'Instant Pot',
          'Instant Pot',
        ])
      })

      it('finds steps with curly quotes and dashes where the markup has straight ones', () => {
        const steps = stepsOf(
          "Don't let it boil - stir often",
          'Add the "good" stock',
        )
        const text = textOf(
          'Stove Top:',
          'Don’t let it boil – stir often',
          'Instant Pot:',
          'Add the “good” stock',
        )

        expect(sectionsOf(headingsFromText(steps, text))).toEqual([
          'Stove Top',
          'Instant Pot',
        ])
      })

      it('finds a step by its start when the page shows more of it, or something else after', () => {
        const long =
          'Simmer with the coconut milk and the stock for 30 minutes, until the sauce thickens and the squash falls apart'
        const steps = stepsOf(ROAST, FRY, long, SERVE)
        const text = textOf(
          'Stove Top:',
          ROAST,
          FRY,
          'Simmer with the coconut milk and the stock for 30 minutes, until it thickens (see note)',
          'To serve:',
          SERVE,
        )

        expect(sectionsOf(headingsFromText(steps, text))).toEqual([
          'Stove Top',
          'Stove Top',
          'Stove Top',
          'To serve',
        ])
      })

      it('finds a step by its first 60 characters when the page shows something else after them', () => {
        const sixty =
          'Simmer gently with the coconut milk and stock for 30 minutes'
        const steps = stepsOf(
          ROAST,
          FRY,
          `${sixty}, until the sauce thickens and the squash falls apart`,
          SERVE,
        )
        const text = textOf(
          'Stove Top:',
          ROAST,
          FRY,
          'Instant Pot:',
          `${sixty} (see the note below)`,
          SERVE,
        )

        expect(sectionsOf(headingsFromText(steps, text))).toEqual([
          'Stove Top',
          'Stove Top',
          'Instant Pot',
          'Instant Pot',
        ])
      })

      it('doesn’t find a step whose first 60 characters the page doesn’t show', () => {
        // The page agrees with the third step for 45 characters
        const fortyFive = 'Stir in the spinach and let it wilt into the '
        const steps = stepsOf(
          ROAST,
          FRY,
          `${fortyFive}sauce, then season to taste with salt and pepper`,
          SERVE,
        )
        const text = textOf(
          'Stove Top:',
          ROAST,
          FRY,
          'Instant Pot:',
          `${fortyFive}curry, then season to taste with salt and pepper`,
          SERVE,
        )

        expect(headingsFromText(steps, text)).toBe(steps)
      })

      it('finds a step as words of their own, not inside another word', () => {
        const steps = stepsOf(ROAST, FRY, 'Stir', 'Serve')
        const text = textOf(
          'For the onion:',
          ROAST,
          FRY,
          'To finish:',
          'Stir',
          'To serve:',
          'Once it’s stirred in, serve',
          'Notes',
          'Reserve any leftovers for lunch',
        )

        expect(sectionsOf(headingsFromText(steps, text))).toEqual([
          'For the onion',
          'For the onion',
          'To finish',
          'To serve',
        ])
      })

      it('takes the steps from the card when the post before it has some of them', () => {
        const text = textOf(
          'How we make it',
          'Stovetop method',
          ROAST,
          'Then fry the onion with the spices.',
          SERVE,
          'Jump to recipe',
          CURRY_CARD,
        )

        expect(sectionsOf(headingsFromText(CURRY, text))).toEqual(BY_METHOD)
      })

      it('takes the sections when a copy of the steps before the card has the same headings', () => {
        const text = textOf(
          'How we make it',
          'Stove Top:',
          ROAST,
          FRY,
          SIMMER,
          SERVE,
          'Instant Pot:',
          ROAST,
          SAUTE,
          PRESSURE,
          SERVE,
          'Jump to recipe',
          CURRY_CARD,
        )

        expect(sectionsOf(headingsFromText(CURRY, text))).toEqual(BY_METHOD)
      })

      it('leaves the steps as they are when the post before the card repeats them under other headings', () => {
        const text = textOf(
          'How we make it',
          'Stovetop method',
          ROAST,
          FRY,
          SIMMER,
          SERVE,
          'Pressure cooker method',
          ROAST,
          SAUTE,
          PRESSURE,
          SERVE,
          'Jump to recipe',
          CURRY_CARD,
        )

        expect(headingsFromText(CURRY, text)).toBe(CURRY)
      })

      it('leaves the steps as they are when photos after the card repeat them under headings of their own', () => {
        const text = textOf(
          'Instructions',
          ROAST,
          FRY,
          SIMMER,
          SERVE,
          'Notes',
          'Keeps for three days in the fridge.',
          'Step by step photos',
          'Make the base:',
          ROAST,
          FRY,
          'Make the curry:',
          SIMMER,
          SERVE,
        )

        expect(headingsFromText(fourSteps, text)).toBe(fourSteps)
      })

      it('leaves the steps as they are when the page’s text was cut after them, perhaps with the card', () => {
        const text = fitText(
          textOf(
            'How we make it',
            'Make the base:',
            ROAST,
            FRY,
            'Make the curry:',
            SIMMER,
            SERVE,
            'More about why we love it. '.repeat(40),
            'Instructions',
            ROAST,
            FRY,
            SIMMER,
            SERVE,
            ...Array.from(
              { length: 40 },
              () => 'I made this last night and we all loved it. Reply',
            ),
          ),
          2000,
        )

        expect(headingsFromText(fourSteps, text)).toBe(fourSteps)
      })

      it('finds headings when nine steps in ten are on the page', () => {
        expect(
          sectionsOf(
            headingsFromText(stepsOf(...TWENTY), halvesOnPage(TWENTY, [3, 15])),
          ),
        ).toEqual(HALVES(20))
      })

      it('leaves the steps as they are when fewer than nine in ten are on the page', () => {
        const steps = stepsOf(...TWENTY)

        expect(headingsFromText(steps, halvesOnPage(TWENTY, [3, 8, 15]))).toBe(
          steps,
        )
      })

      it('leaves the steps as they are when the page has them in another order', () => {
        const steps = stepsOf(...TEN)
        const shown = [...TEN.slice(0, 6), TEN[7], TEN[6], ...TEN.slice(8)]

        expect(headingsFromText(steps, tenOnPage(shown))).toBe(steps)
      })

      it('leaves the steps as they are when a step’s start is only before the step before it', () => {
        const long = `${TEN[7]}, which goes on for a good while longer than the others`
        const steps = stepsOf(...TEN.slice(0, 7), long, ...TEN.slice(8))
        const shown = [
          ...TEN.slice(0, 6),
          `${TEN[7]}, which goes on for a good while (see below)`,
          TEN[6],
          ...TEN.slice(8),
        ]

        expect(headingsFromText(steps, tenOnPage(shown))).toBe(steps)
      })

      it('never finds a step inside a heading', () => {
        const steps = stepsOf(
          'Mix the flour and butter',
          'Roll out the dough',
          'Whip the cream',
          'Serve',
          'Top with berries',
        )
        const text = textOf(
          'For the pastry:',
          '- Mix the flour and butter',
          '- Roll out the dough',
          'For the cream:',
          '- Whip the cream',
          '- Serve',
          'TO SERVE',
          '- Top with berries',
        )

        expect(sectionsOf(headingsFromText(steps, text))).toEqual([
          'For the pastry',
          'For the pastry',
          'For the cream',
          'For the cream',
          'TO SERVE',
        ])
      })
    })

    describe('headings', () => {
      it('takes the last of two heading lines', () => {
        expect(
          sectionsOf(
            headingsFromText(fourSteps, withBetween('Oven:', 'For the sauce:')),
          ),
        ).toEqual(['Stove Top', 'Stove Top', 'For the sauce', 'Instant Pot'])
      })

      it.each([
        ['three heading lines', ['Oven:', 'ROASTING', 'For the sauce:']],
        [
          'a heading and a sentence',
          ['For the sauce:', 'Let it cool completely'],
        ],
        [
          'a sentence and a heading',
          ['Let it cool completely', 'For the sauce:'],
        ],
        [
          'a way’s heading and a note',
          ['Instant Pot:', 'You can also use a Ninja Foodi.'],
        ],
      ])(
        'leaves the steps as they are with %s between two of them',
        (_, between) => {
          expect(headingsFromText(fourSteps, withBetween(...between))).toBe(
            fourSteps,
          )
        },
      )

      it('takes a way to cook without a colon as a heading', () => {
        const text = textOf(
          'Instructions',
          'Oven Baked Squash Curry',
          ROAST,
          FRY,
          'Grilled Squash Curry',
          SIMMER,
          SERVE,
        )

        expect(sectionsOf(headingsFromText(fourSteps, text))).toEqual([
          'Oven Baked Squash Curry',
          'Oven Baked Squash Curry',
          'Grilled Squash Curry',
          'Grilled Squash Curry',
        ])
      })

      it('keeps a heading as written, without its colon or a list’s bullet', () => {
        const text = textOf(
          '- CHARCOAL GRILL:',
          ROAST,
          FRY,
          '- Make the sauce:',
          SIMMER,
          SERVE,
        )

        expect(sectionsOf(headingsFromText(fourSteps, text))).toEqual([
          'CHARCOAL GRILL',
          'CHARCOAL GRILL',
          'Make the sauce',
          'Make the sauce',
        ])
      })

      it('looks past lone bullets and step numbers, and ads', () => {
        const text = textOf(
          'Stove Top:',
          '-',
          ROAST,
          FRY,
          'ADVERTISEMENT',
          'Instant Pot:',
          'Step 3',
          '-',
          '3',
          SIMMER,
          'Advertisement',
          SERVE,
        )

        expect(sectionsOf(headingsFromText(fourSteps, text))).toEqual([
          'Stove Top',
          'Stove Top',
          'Instant Pot',
          'Instant Pot',
        ])
      })

      it.each([
        ['a sentence', 'Let it cool completely'],
        ['a line ending a sentence', 'STIR WELL.'],
        ['a question', 'IS IT DONE?'],
        ['an exclamation', 'ENJOY!'],
        ['a line trailing off', 'Or in the slow cooker…'],
        ['an ad on its own', 'ADVERTISEMENT'],
        ['the steps’ title', 'Instructions:'],
      ])('doesn’t take %s as a heading', (_, line) => {
        expect(
          sectionsOf(headingsFromText(fourSteps, withBetween(line))),
        ).toEqual(['Stove Top', 'Stove Top', 'Stove Top', 'Instant Pot'])
      })

      it.each([
        ['a line with digits', 'Oven at 200C:'],
        ['a way’s heading with digits', 'Instant Pot (6 quart):'],
        ['a numbered heading', 'Step 2: For the sauce:'],
        ['a step with a way’s label', 'SLOW COOKER: COOK IT ALL ON LOW'],
        ['a way’s label and more', 'Slow cooker: low and slow'],
      ])(
        'leaves the steps as they are with %s between them, which isn’t taken as a heading but may start another way',
        (_, line) => {
          expect(headingsFromText(fourSteps, withBetween(line))).toBe(fourSteps)
        },
      )

      it('doesn’t carry a way’s section on past a heading it can’t take', () => {
        const steps = stepsOf('Season the squash', ROAST, FRY, SAUTE, PRESSURE)
        const text = textOf(
          'Instructions',
          'Season the squash',
          'Stove Top:',
          ROAST,
          FRY,
          'Instant Pot (6 quart):',
          SAUTE,
          PRESSURE,
        )

        expect(headingsFromText(steps, text)).toBe(steps)
      })

      it.each([
        ['shown otherwise', ['Step number six', 'of the method']],
        ['not shown', []],
      ])(
        'leaves the steps as they are when the first step after a heading is %s',
        (_, shownSixth) => {
          const steps = stepsOf(...TEN)
          const text = textOf(
            'Instructions',
            TEN[0],
            'Stove Top:',
            ...TEN.slice(1, 5),
            'Instant Pot:',
            ...shownSixth,
            ...TEN.slice(6),
          )

          expect(headingsFromText(steps, text)).toBe(steps)
        },
      )

      it('doesn’t take a step’s own text as a heading', () => {
        const steps = stepsOf(ROAST, FRY, SIMMER, SERVE, 'SPRINKLE WITH CHIVES')
        const text = textOf(
          'Stove Top:',
          ROAST,
          FRY,
          'SPRINKLE WITH CHIVES',
          SIMMER,
          'Instant Pot:',
          SERVE,
          'SPRINKLE WITH CHIVES',
        )

        expect(sectionsOf(headingsFromText(steps, text))).toEqual([
          'Stove Top',
          'Stove Top',
          'Stove Top',
          'Instant Pot',
          'Instant Pot',
        ])
      })

      it('takes only the line just before the first step as its heading', () => {
        const text = textOf(
          'Stove Top:',
          'Keep Screen Awake',
          ROAST,
          FRY,
          'Instant Pot:',
          SIMMER,
          SERVE,
        )

        expect(sectionsOf(headingsFromText(fourSteps, text))).toEqual([
          undefined,
          undefined,
          'Instant Pot',
          'Instant Pot',
        ])
      })

      it.each([
        'INSTRUCTIONS',
        'Directions:',
        'METHOD',
        'HOW TO MAKE IT',
        'Cooking instructions:',
      ])(
        'doesn’t take the steps’ title, “%s”, before the first step as a heading',
        title => {
          const text = textOf(
            'Stove Top:',
            title,
            ROAST,
            FRY,
            'Instant Pot:',
            SIMMER,
            SERVE,
          )

          expect(sectionsOf(headingsFromText(fourSteps, text))).toEqual([
            undefined,
            undefined,
            'Instant Pot',
            'Instant Pot',
          ])
        },
      )

      it('takes a heading that only some of the steps are under', () => {
        const text = textOf(ROAST, FRY, SIMMER, 'To serve:', SERVE)

        expect(sectionsOf(headingsFromText(fourSteps, text))).toEqual([
          undefined,
          undefined,
          undefined,
          'To serve',
        ])
      })

      it('leaves the steps as they are when one heading is over all of them', () => {
        const text = textOf(
          'How To Make Baked Squash Curry',
          ROAST,
          FRY,
          SIMMER,
          SERVE,
        )

        expect(headingsFromText(fourSteps, text)).toBe(fourSteps)
      })
    })

    it('leaves steps that already have a section as they are', () => {
      const steps = CURRY.map((step, index) =>
        index === 0 ? { ...step, section: 'Prep' } : step,
      )

      expect(headingsFromText(steps, CURRY_CARD)).toBe(steps)
    })

    it('leaves the steps as they are without the page’s text', () => {
      expect(headingsFromText(CURRY, '')).toBe(CURRY)
      expect(headingsFromText([], CURRY_CARD)).toEqual([])
    })
  })
})
