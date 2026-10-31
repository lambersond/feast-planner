/** @jest-environment node */
import { labelledMethods, methodSteps, splitMethods } from './method-steps'
import { splitStep } from '@/utils/recipe-lines'

type Step = { text: string; section?: string | null; id?: number }

// A made-up lentil soup's methods, each given as one paragraph
const PRESSURE_COOKED =
  'Heat the oil in the inner pot on the Sauté setting and soften the onion, about 5 minutes. Add the lentils, the stock and the tomatoes, and stir well. Lock the lid and pressure cook on high for 12 minutes. Let the pressure release naturally for 10 minutes, then release the rest. Stir in the spinach until it wilts, and season to taste.'
const SIMMERED =
  'Soften the onion in the oil in a large pot over medium heat, about 5 minutes. Add the lentils, the stock and the tomatoes, and bring it all to a boil. Cover and simmer gently, stirring now and then, until the lentils are soft, about 40 minutes. Stir in the spinach until it wilts, and season to taste.'

// The steps a paragraph is split into, in a section
const splitIn = (section: string | undefined, text: string) =>
  splitStep(text).parts.map(part => ({ text: part, section }))

describe('server/recipe-import/method-steps', () => {
  describe('labelledMethods', () => {
    it('puts steps labelled with different ways to cook in their own sections, without the label', () => {
      const steps: Step[] = [
        { text: 'Rinse the lentils.' },
        { text: 'Instant Pot directions: Pressure cook for 12 minutes.' },
        { text: 'Slow Cooker: Cook on low for 8 hours.' },
        { text: 'Serve with bread.' },
      ]

      expect(labelledMethods(steps)).toEqual([
        { text: 'Rinse the lentils.' },
        {
          text: 'Pressure cook for 12 minutes.',
          section: 'Instant Pot directions',
        },
        { text: 'Cook on low for 8 hours.', section: 'Slow Cooker' },
        { text: 'Serve with bread.' },
      ])
    })

    it('labels steps already in a section', () => {
      expect(
        labelledMethods([
          { text: 'Microwave: Heat until bubbling.', section: 'Sauce' },
          { text: 'Stovetop: Simmer until thick.', section: 'Sauce' },
        ]),
      ).toEqual([
        { text: 'Heat until bubbling.', section: 'Microwave' },
        { text: 'Simmer until thick.', section: 'Stovetop' },
      ])
    })

    it.each([
      [
        'one labelled step',
        [{ text: 'Oven: 350°F.' }, { text: 'Bake the bread.' }],
      ],
      [
        'labels for the same way',
        [
          { text: 'Slow cooker: Cook on low.' },
          { text: 'For the slow cooker: Stir and serve.' },
        ],
      ],
      [
        'labels for the same way in different words',
        [
          { text: 'Oven: Preheat to 350°F and grease a pan.' },
          { text: 'Mix the batter and pour it into the pan.' },
          { text: 'Bake: 25 minutes, until a skewer comes out clean.' },
          { text: 'Cool before slicing.' },
        ],
      ],
      [
        'labels that name no way to cook',
        [
          { text: 'Note: Rinse well.' },
          { text: 'Tip: Use green lentils.' },
          { text: 'Stovetop: Simmer.' },
        ],
      ],
    ])('leaves the steps as they are with %s', (_, steps) => {
      expect(labelledMethods(steps)).toBe(steps)
    })

    it('makes a step that is only a way’s heading the section of the steps after it', () => {
      expect(
        labelledMethods([
          { text: 'Rinse the lentils.' },
          { text: 'STOVE TOP DIRECTIONS' },
          { text: 'Simmer for 40 minutes.' },
          { text: 'Season to taste.' },
          { text: 'Instant Pot:' },
          { text: 'Pressure cook for 12 minutes.' },
          { text: 'Ladle into bowls.', section: 'To serve' },
        ]),
      ).toEqual([
        { text: 'Rinse the lentils.' },
        { text: 'Simmer for 40 minutes.', section: 'STOVE TOP DIRECTIONS' },
        { text: 'Season to taste.', section: 'STOVE TOP DIRECTIONS' },
        { text: 'Pressure cook for 12 minutes.', section: 'Instant Pot' },
        { text: 'Ladle into bowls.', section: 'To serve' },
      ])
    })

    it('doesn’t take a step with a label for a heading, though it reads as one', () => {
      expect(
        labelledMethods([
          { text: 'Slow cooker: all of it on low' },
          { text: 'Stir well.' },
          { text: 'Oven: Bake for 20 minutes.' },
        ]),
      ).toEqual([
        { text: 'all of it on low', section: 'Slow cooker' },
        { text: 'Stir well.' },
        { text: 'Bake for 20 minutes.', section: 'Oven' },
      ])
    })

    it('ends a heading’s section at the next label', () => {
      expect(
        labelledMethods([
          { text: 'Stovetop' },
          { text: 'Simmer for 40 minutes.' },
          { text: 'Slow cooker: Cook on low for 8 hours.' },
          { text: 'Serve with bread.' },
        ]),
      ).toEqual([
        { text: 'Simmer for 40 minutes.', section: 'Stovetop' },
        { text: 'Cook on low for 8 hours.', section: 'Slow cooker' },
        { text: 'Serve with bread.' },
      ])
    })

    it.each([
      [
        'steps',
        [
          { text: 'Preheat the oven to 425°F' },
          { text: 'Line a baking sheet with parchment' },
          { text: 'Roast 35 minutes, turning once' },
          { text: 'Remove from the oven' },
          { text: 'Sprinkle with parsley and serve' },
        ],
      ],
      [
        'a recipe with one way’s label',
        [
          { text: 'Oven: 350°F' },
          { text: 'Mix the flour, sugar and butter' },
          { text: 'Press into the pan and bake 20 minutes' },
          { text: 'Top with crispy baked shallots' },
        ],
      ],
    ])(
      'doesn’t take steps that say more than a way to cook for its headings, in %s',
      (_, steps) => {
        expect(labelledMethods(steps)).toBe(steps)
      },
    )

    it('needs two ways named, so a lone heading stays a step', () => {
      const steps = [{ text: 'Oven' }, { text: 'Bake for 20 minutes.' }]

      expect(labelledMethods(steps)).toBe(steps)
    })

    it('keeps the steps’ other fields', () => {
      const [first] = labelledMethods([
        { text: 'Oven: Bake for 20 minutes.', id: 1 },
        { text: 'Air fryer: Air fry for 12 minutes.', id: 2 },
      ])

      expect(first).toEqual({
        text: 'Bake for 20 minutes.',
        section: 'Oven',
        id: 1,
      })
    })
  })

  describe('splitMethods', () => {
    it('splits each way to cook that came as one paragraph, in its section', () => {
      const { steps, guessed } = splitMethods([
        { text: PRESSURE_COOKED, section: 'Instant Pot' },
        { text: SIMMERED, section: 'Stovetop' },
      ])

      expect(steps).toEqual([
        ...splitIn('Instant Pot', PRESSURE_COOKED),
        ...splitIn('Stovetop', SIMMERED),
      ])
      expect(steps.length).toBeGreaterThan(4)
      expect(guessed).toBe(true)
    })

    it('splits the steps every way shares, before and after, when they’re one paragraph', () => {
      const { steps } = splitMethods([
        { text: SIMMERED },
        { text: 'Pressure cook for 12 minutes.', section: 'Instant Pot' },
        { text: 'Simmer for 40 minutes.', section: 'Stovetop' },
        { text: PRESSURE_COOKED, section: 'To serve' },
      ])

      expect(steps).toEqual([
        ...splitIn(undefined, SIMMERED).map(({ text }) => ({ text })),
        { text: 'Pressure cook for 12 minutes.', section: 'Instant Pot' },
        { text: 'Simmer for 40 minutes.', section: 'Stovetop' },
        ...splitIn('To serve', PRESSURE_COOKED),
      ])
    })

    it('leaves a way to cook of several steps as they are', () => {
      const given = [
        { text: PRESSURE_COOKED, section: 'Instant Pot' },
        { text: 'Serve hot.', section: 'Instant Pot' },
        { text: 'Simmer for 40 minutes.', section: 'Stovetop' },
      ]

      expect(splitMethods(given)).toEqual({ steps: given, guessed: false })
    })

    it('doesn’t call a split on a way’s own numbering a guess', () => {
      expect(
        splitMethods([
          { text: '1. Pressure cook. 2. Release.', section: 'Instant Pot' },
          { text: 'Simmer for 40 minutes.', section: 'Stovetop' },
        ]),
      ).toEqual({
        steps: [
          { text: 'Pressure cook.', section: 'Instant Pot' },
          { text: 'Release.', section: 'Instant Pot' },
          { text: 'Simmer for 40 minutes.', section: 'Stovetop' },
        ],
        guessed: false,
      })
    })

    it('splits a recipe with one way only when its whole method is one step', () => {
      const sauce = [
        { text: SIMMERED, section: 'For the sauce' },
        { text: 'Toss with the pasta.' },
      ]

      expect(splitMethods(sauce)).toEqual({ steps: sauce, guessed: false })
      expect(splitMethods([{ text: SIMMERED }]).steps).toEqual(
        splitIn(undefined, SIMMERED).map(({ text }) => ({ text })),
      )
    })
  })

  describe('methodSteps', () => {
    it('labels the ways to cook, then splits each one that came as a paragraph', () => {
      expect(
        methodSteps([
          { text: `Instant Pot: ${PRESSURE_COOKED}` },
          { text: `Stovetop: ${SIMMERED}` },
        ]),
      ).toEqual({
        steps: [
          ...splitIn('Instant Pot', PRESSURE_COOKED),
          ...splitIn('Stovetop', SIMMERED),
        ],
        guessed: true,
      })
    })
  })
})
