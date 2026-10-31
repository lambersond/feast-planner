import {
  isMethodHeading,
  isOnlyMethodHeading,
  methodInTitle,
  methodKeyOf,
  methodLabelOf,
  methodsNamedBy,
  methodsOf,
} from './cooking-methods'

type Step = { text: string; section?: string; id?: number }

// Steps in a section, one for each text
const inSection = (section: string | undefined, ...texts: string[]): Step[] =>
  texts.map(text => (section ? { text, section } : { text }))

// The methods' names, or `undefined` when there are none
const namesOf = (steps: Step[]) =>
  methodsOf(steps)?.methods.map(method => method.name)

// Methods with these names
const methods = (...names: string[]) => names.map(name => ({ name }))

// A made-up lentil soup that can be made in an Instant Pot or on the stove,
// with prep before and serving after that both ways share
const LENTIL_SOUP = [
  ...inSection('Prep work', 'Rinse the lentils.', 'Chop the onion.'),
  ...inSection(
    'Instant Pot Instructions:',
    'Sauté the onion on the Sauté setting.',
    'Pressure cook on high for 12 minutes.',
  ),
  ...inSection(
    'Stovetop Instructions:',
    'Soften the onion in a large pot.',
    'Simmer, covered, for 40 minutes.',
  ),
  ...inSection(undefined, 'Season and serve with lemon.'),
]

describe('utils/cooking-methods', () => {
  describe('isMethodHeading', () => {
    it.each([
      'Instant Pot',
      'InstantPot',
      'Pressure cooker',
      'Pressure cooking',
      'Multicooker',
      'Multi-cooker',
      'Ninja Foodi',
      'Slow cooker',
      'Crock Pot',
      'Crock-Pot',
      'Crockpot',
      'Stovetop',
      'Stove top',
      'Stove-top',
      'Stove',
      'Oven',
      'Oven baked',
      'Oven-baked',
      'Baked',
      'Baking',
      'Bake',
      'Air fryer',
      'Air fry',
      'Air-fryer',
      'Air fried',
      'Air-fried',
      'Grill',
      'Grilled',
      'Grilling',
      'Charcoal grill',
      'Gas grill',
      'Smoker',
      'Sous vide',
      'Microwave',
      'Dutch oven',
    ])('takes "%s" for a way to cook', heading => {
      expect(isMethodHeading(heading)).toBe(true)
    })

    it('reads a method in any case, with what is around it', () => {
      expect(isMethodHeading('INSTANT POT INSTRUCTIONS')).toBe(true)
      expect(isMethodHeading('For the slow cooker:')).toBe(true)
      expect(isMethodHeading('In the oven')).toBe(true)
    })

    it('takes a method leading a few words for a dish made that way', () => {
      expect(isMethodHeading('Instant Pot Bone Broth')).toBe(true)
      expect(isMethodHeading('Oven Baked BBQ Chicken Thighs')).toBe(true)
      expect(isMethodHeading('Chili in the slow cooker')).toBe(true)
    })

    it('takes no more than seven words, unless all of them say how', () => {
      expect(isMethodHeading('Slow cooker chicken and corn soup tonight')).toBe(
        true,
      )
      expect(
        isMethodHeading('Slow cooker chicken and corn soup for tonight'),
      ).toBe(false)
      expect(isMethodHeading('In the Instant Pot or in the slow cooker')).toBe(
        true,
      )
    })

    it('takes a heading too long for one for a sentence', () => {
      expect(
        isMethodHeading(
          'In the Instant Pot or in the slow cooker or on the stovetop or in the oven or air fryer',
        ),
      ).toBe(false)
    })

    it('takes a method to do for a heading when it says to do it', () => {
      expect(isMethodHeading('To air fry the wings')).toBe(true)
      expect(isMethodHeading('Air fry the wings')).toBe(false)
      expect(isMethodHeading('To bake them in batches')).toBe(true)
      expect(isMethodHeading('To cook the wings in the oven')).toBe(true)
      expect(isMethodHeading('Bake them in batches')).toBe(false)
    })

    it('needs a method word, a whole word', () => {
      expect(isMethodHeading('Prep Salmon')).toBe(false)
      expect(isMethodHeading('For the sauce')).toBe(false)
      expect(isMethodHeading('Grillades')).toBe(false)
      expect(isMethodHeading('Ovenproof dish')).toBe(false)
      expect(isMethodHeading('')).toBe(false)
    })

    it('takes "slow cook" without "cooker" for a stage, not a way', () => {
      expect(isMethodHeading('Slow cook')).toBe(false)
      expect(isMethodHeading('Pressure cook')).toBe(false)
    })

    it('takes a Dutch oven for a way only when it is all the heading says', () => {
      expect(isMethodHeading('Dutch Oven Pot Roast')).toBe(false)
      expect(isMethodHeading('For the Dutch oven:')).toBe(true)
    })

    it.each([
      'Slow cooker sauce',
      'Oven-baked glaze',
      'Air fryer crust',
      'Grilled chicken marinade',
      'Oven-baked topping',
      'Instant Pot filling',
      'Pizza dough in the oven',
      'Beer batter for the air fryer',
      'Instant Pot dressing',
      'To serve from the slow cooker',
      'Serving from the slow cooker',
      'Grilled garnishes',
      'Instant Pot prep work',
      'Preparation for the smoker',
      'Oven assembly',
      'Assemble in the slow cooker',
      'Finishing in the oven',
      'Make ahead in the slow cooker',
      'Instant Pot notes',
      'Air fryer tips',
      'Slow cooker variations',
      'Air fryer substitutions',
      'Slow cooker storage',
      'Storing grilled chicken',
      'Leftovers in the microwave',
      'Reheating in the microwave',
      'Freezing grilled chicken',
      'Abbreviated recipe (slow cooker)',
      'Full recipe (slow cooker)',
    ])('takes "%s" for part of a dish or a stage, not a way', heading => {
      expect(isMethodHeading(heading)).toBe(false)
    })

    it.each([
      'Grill the chicken',
      'Microwave until melted',
      'Bake in the oven',
      'Air fry 10 minutes',
      'Bake for 20 minutes.',
      'Cook in the slow cooker',
      'Pressure cook in the Instant Pot',
      'Finish on the grill',
      'Oven roast the vegetables',
      'Slow cooker on low',
      'Stovetop works best.',
      'On the grill for a few minutes',
    ])('takes "%s" for a step, not a heading', heading => {
      expect(isMethodHeading(heading)).toBe(false)
    })
  })

  describe('isOnlyMethodHeading', () => {
    it.each([
      'Stovetop Method',
      'INSTANT POT',
      'In the slow cooker',
      'For the Instant Pot:',
      'Instant Pot (slow cooker function)',
    ])('takes "%s" for only a way to cook', heading => {
      expect(isOnlyMethodHeading(heading)).toBe(true)
    })

    it.each([
      'Grilled chicken',
      'Instant Pot bone broth',
      'More Instant Pot recipes',
      'For the sauce',
      'Grill the chicken',
    ])('takes "%s" for more than a way to cook, or not one', heading => {
      expect(isOnlyMethodHeading(heading)).toBe(false)
    })
  })

  describe('methodKeyOf', () => {
    it.each([
      ['For the Instant Pot:', 'instant pot'],
      ['For Slow Cooker', 'slow cooker'],
      ['For an air fryer', 'air fryer'],
      ['To make it in the Instant Pot', 'instant pot'],
      ['To make on a stovetop', 'stovetop'],
      ['To cook in the slow cooker', 'slow cooker'],
      ['How to make it in the Crock-Pot', 'crock pot'],
      ['How to make Instant Pot chili', 'instant pot chili'],
      ['Make it in the oven', 'oven'],
      ['To air fry', 'air fry'],
      ['Alternative: Slow cooker', 'slow cooker'],
      ['Alternate method: Instant Pot', 'instant pot'],
      ['Alternative option - Stovetop', 'stovetop'],
      ['Alternate oven method', 'oven'],
      ['Or, on the grill', 'on the grill'],
      ['3a. Slow cooker', 'slow cooker'],
      ['1) Stovetop', 'stovetop'],
      ['(2) Stovetop', 'stovetop'],
      ['Step 2: Stovetop', 'stovetop'],
      ['Option 1 - Instant Pot', 'instant pot'],
      ['– Air fryer', 'air fryer'],
      ['• Oven', 'oven'],
      ['STOVETOP:', 'stovetop'],
      ['Oven Instructions *', 'oven'],
      ['Instant Pot Instructions', 'instant pot'],
      ['Stovetop directions', 'stovetop'],
      ['Air fryer method', 'air fryer'],
      ['Slow cooker version', 'slow cooker'],
      ['Slow cooker function', 'slow cooker'],
      ['Slow cooker alternative', 'slow cooker'],
      ['Instant Pot –', 'instant pot'],
      ['1 - Instant Pot', 'instant pot'],
      ['Microwave option', 'microwave'],
      [
        'Instant Pot (slow cooker function)',
        'instant pot (slow cooker function)',
      ],
      [
        'Instant Pot (pressure cook function)',
        'instant pot (pressure cook function)',
      ],
      ['Oven (375°F)', 'oven'],
      ['Stovetop (with lean beef)', 'stovetop'],
      ['Instant Pot (pressure cooking, 10 minutes)', 'instant pot'],
    ])('reads "%s" as the method "%s"', (heading, key) => {
      expect(methodKeyOf(heading)).toBe(key)
    })

    it('gives nothing for a heading that names no method', () => {
      expect(methodKeyOf('For the sauce')).toBeUndefined()
    })
  })

  describe('methodsNamedBy', () => {
    it('reads the same way in different words as the same', () => {
      expect(methodsNamedBy('Oven:')).toBe('Oven')
      expect(methodsNamedBy('Bake')).toBe('Oven')
      expect(methodsNamedBy('Oven baked')).toBe('Oven')
      expect(methodsNamedBy('For the Crock-Pot')).toBe('Slow cooker')
    })

    it('reads every way a heading names', () => {
      expect(methodsNamedBy('Instant Pot (slow cooker function)')).toBe(
        'Instant Pot and Slow cooker',
      )
      expect(methodsNamedBy('Stovetop')).not.toBe(methodsNamedBy('Oven'))
    })

    it('gives nothing for a heading that names no way', () => {
      expect(methodsNamedBy('For the sauce')).toBeUndefined()
    })
  })

  describe('methodLabelOf', () => {
    it("splits a method's label from the start of a step", () => {
      expect(
        methodLabelOf('Instant Pot directions: Add everything to the pot.'),
      ).toEqual({
        label: 'Instant Pot directions',
        text: 'Add everything to the pot.',
      })
      expect(methodLabelOf('Slow Cooker: Cook on low for 8 hours.')).toEqual({
        label: 'Slow Cooker',
        text: 'Cook on low for 8 hours.',
      })
    })

    it('leaves a step that starts with any other label', () => {
      expect(methodLabelOf('Note: an Instant Pot works too.')).toBeUndefined()
      expect(methodLabelOf('Make the sauce: whisk it all.')).toBeUndefined()
    })

    it('leaves a step without a label', () => {
      expect(methodLabelOf('Bake until golden.')).toBeUndefined()
      expect(methodLabelOf('Oven:350°F')).toBeUndefined()
    })
  })

  describe('methodsOf', () => {
    it('splits the methods from the steps every method shares', () => {
      expect(methodsOf(LENTIL_SOUP)).toEqual({
        before: LENTIL_SOUP.slice(0, 2),
        methods: [
          {
            name: 'Instant Pot',
            section: 'Instant Pot Instructions:',
            steps: LENTIL_SOUP.slice(2, 4),
          },
          {
            name: 'Stovetop',
            section: 'Stovetop Instructions:',
            steps: LENTIL_SOUP.slice(4, 6),
          },
        ],
        after: LENTIL_SOUP.slice(6),
      })
    })

    it('keeps every step once, in order', () => {
      const found = methodsOf(LENTIL_SOUP)
      expect([
        ...(found?.before ?? []),
        ...(found?.methods.flatMap(method => method.steps) ?? []),
        ...(found?.after ?? []),
      ]).toEqual(LENTIL_SOUP)
    })

    it('finds nothing in a recipe without sections', () => {
      expect(
        methodsOf(inSection(undefined, 'Preheat the oven.', 'Bake 1 hour.')),
      ).toBeUndefined()
      expect(methodsOf([])).toBeUndefined()
    })

    it('needs two methods, so a lone "Bake" section is a stage', () => {
      const steps = [
        ...inSection('Make the batter', 'Whisk the eggs.'),
        ...inSection('Bake', 'Bake for 30 minutes.'),
      ]
      expect(methodsOf(steps)).toBeUndefined()
    })

    it('finds nothing among sections for the parts of a dish', () => {
      const steps = [
        ...inSection('For the glaze', 'Whisk the honey and soy.'),
        ...inSection('For the salmon', 'Roast the salmon.'),
        ...inSection('To serve', 'Spoon over the glaze.'),
      ]
      expect(methodsOf(steps)).toBeUndefined()
    })

    it('takes one heading in different words as one method', () => {
      const steps = [
        ...inSection('Instant Pot', 'Pressure cook 5 minutes.'),
        ...inSection('For the Instant Pot:', 'Release the pressure.'),
      ]
      expect(methodsOf(steps)).toBeUndefined()
    })

    it("keeps a section between two methods with the one before, as that method's part", () => {
      const steps = [
        ...inSection('Air fryer', 'Air fry the wings 20 minutes.'),
        ...inSection('Crispy coating', 'Toss in the starch.'),
        ...inSection('Oven', 'Bake the wings 45 minutes.'),
      ]
      expect(methodsOf(steps)?.methods).toEqual([
        { name: 'Air fryer', section: 'Air fryer', steps: steps.slice(0, 2) },
        { name: 'Oven', section: 'Oven', steps: steps.slice(2) },
      ])
      expect(methodsOf(steps)?.methods[0].steps[1].section).toBe(
        'Crispy coating',
      )
    })

    it('keeps unsectioned steps between two methods with the one before', () => {
      const steps = [
        ...inSection('Slow cooker', 'Cook on low 8 hours.'),
        ...inSection(undefined, 'Shred the pork.'),
        ...inSection('Instant Pot', 'Pressure cook 60 minutes.'),
      ]
      expect(methodsOf(steps)?.methods[0].steps).toEqual(steps.slice(0, 2))
    })

    it('carries on a method its heading comes back to after a part of it', () => {
      const steps = [
        ...inSection('Instant Pot', 'Pressure cook 10 minutes.'),
        ...inSection('Sauce', 'Thicken on Sauté.'),
        ...inSection('Instant Pot', 'Return the chicken.'),
        ...inSection('Stovetop', 'Simmer 40 minutes.'),
      ]
      expect(namesOf(steps)).toEqual(['Instant Pot', 'Stovetop'])
      expect(methodsOf(steps)?.methods[0].steps).toEqual(steps.slice(0, 3))
    })

    it('keeps the steps of one method in different words together', () => {
      const steps = [
        ...inSection('Instant Pot', 'Sauté the onion.'),
        ...inSection('For the Instant Pot:', 'Pressure cook 10 minutes.'),
        ...inSection('Stovetop', 'Simmer 40 minutes.'),
      ]
      expect(namesOf(steps)).toEqual(['Instant Pot', 'Stovetop'])
      expect(methodsOf(steps)?.methods[0].steps).toEqual(steps.slice(0, 2))
    })

    it('keeps methods whose steps are the same', () => {
      const steps = [
        ...inSection('Instant Pot (slow cooker function)', 'Add it all.'),
        ...inSection('Instant Pot (pressure cooking function)', 'Add it all.'),
      ]
      expect(namesOf(steps)).toEqual([
        'Instant Pot (slow cooker function)',
        'Instant Pot (pressure cooking function)',
      ])
    })

    it('keeps methods apart by the function they say to use', () => {
      const steps = [
        ...inSection('FOR THE INSTANT POT (PRESSURE COOK FUNCTION)', 'Add.'),
        ...inSection('FOR THE INSTANT POT (SLOW COOK FUNCTION)', 'Add.'),
      ]
      expect(namesOf(steps)).toEqual([
        'Instant Pot (pressure cook function)',
        'Instant Pot (slow cook function)',
      ])
    })

    it('keeps a step just as it is given, with its other fields', () => {
      // As a saved recipe's steps come, a step without a section having none
      const steps: { id: number; text: string; section: string | null }[] = [
        { id: 1, text: 'Grill 10 minutes.', section: 'Grill' },
        { id: 2, text: 'Bake 25 minutes.', section: 'Oven' },
        { id: 3, text: 'Rest.', section: '' },
      ]
      const found = methodsOf(steps)
      expect(found?.methods[0].steps[0]).toBe(steps[0])
      expect(found?.after).toEqual([steps[2]])
    })

    describe('with headings that name a dish', () => {
      it('takes ways to make the same dish for methods named for them', () => {
        const steps = [
          ...inSection('Instant Pot Bone Broth', 'Pressure cook 2 hours.'),
          ...inSection('Slow Cooker Bone Broth', 'Cook on low 18 hours.'),
        ]
        expect(namesOf(steps)).toEqual(['Instant Pot', 'Slow cooker'])
      })

      it('takes one dish beside a plain method, naming it as written', () => {
        const steps = [
          ...inSection('Instant Pot Chili', 'Pressure cook 15 minutes.'),
          ...inSection('Stovetop', 'Simmer an hour.'),
        ]
        expect(namesOf(steps)).toEqual(['Instant Pot chili', 'Stovetop'])
      })

      it('takes a dish of its own after plain methods for a part they share', () => {
        const steps = [
          ...inSection('Slow Cooker', 'Cook on low 8 hours.'),
          ...inSection('Instant Pot', 'Pressure cook 40 minutes.'),
          ...inSection('Stovetop Gravy', 'Whisk the juices with flour.'),
        ]
        expect(namesOf(steps)).toEqual(['Slow cooker', 'Instant Pot'])
        expect(methodsOf(steps)?.after).toEqual(steps.slice(2))
      })

      it('takes ways to make different dishes for parts of one', () => {
        const steps = [
          ...inSection('Instant Pot Rice', 'Pressure cook the rice.'),
          ...inSection('Air Fryer Croutons', 'Air fry the bread.'),
        ]
        expect(methodsOf(steps)).toBeUndefined()
      })

      it('takes a food named by how it is cooked for a part of the dish', () => {
        const steps = [
          ...inSection('Grilled chicken', 'Grill the chicken.'),
          ...inSection('Oven', 'Bake the assembled bowls.'),
        ]
        expect(methodsOf(steps)).toBeUndefined()
      })

      it('takes a food named by its method and how it is cooked for a part of the dish', () => {
        const steps = [
          ...inSection('Slow cooker', 'Cook the stew on low.'),
          ...inSection('Oven Roasted Vegetables', 'Roast the carrots.'),
        ]
        expect(methodsOf(steps)).toBeUndefined()
      })

      it('takes what to do to a food for a stage of the dish', () => {
        const steps = [
          ...inSection('Grill Chicken', 'Grill the chicken.'),
          ...inSection('Oven', 'Bake the assembled bowls.'),
        ]
        expect(methodsOf(steps)).toBeUndefined()
      })

      it('takes it for a method beside another way to do it', () => {
        const steps = [
          ...inSection('To grill the chicken', 'Grill 6 minutes a side.'),
          ...inSection('To bake the chicken', 'Bake 25 minutes.'),
        ]
        expect(namesOf(steps)).toEqual(['Grill', 'Oven'])
      })

      it('takes it for a method beside another way to cook that food', () => {
        const steps = [
          ...inSection('Grilled BBQ chicken', 'Grill the chicken.'),
          ...inSection('Oven Baked BBQ Chicken', 'Bake the chicken.'),
        ]
        expect(namesOf(steps)).toEqual(['Grill', 'Oven'])
      })
    })

    describe('names', () => {
      it('names a method by the method alone when that is all its heading says', () => {
        const steps = [
          ...inSection('FOR THE CROCKPOT:', 'Cook on low.'),
          ...inSection('Stove Top Directions', 'Simmer.'),
          ...inSection('Oven Baking instructions', 'Bake.'),
          ...inSection('Air fry', 'Air fry.'),
          ...inSection('Pressure cooking', 'Pressure cook.'),
        ]
        expect(namesOf(steps)).toEqual([
          'Slow cooker',
          'Stovetop',
          'Oven',
          'Air fryer',
          'Pressure cooker',
        ])
      })

      it('has a name of its own for every way to cook', () => {
        const steps = [
          ...inSection('INSTANT POT', 'Pressure cook.'),
          ...inSection('For the pressure cooker:', 'Pressure cook.'),
          ...inSection('Slow Cooker Method', 'Cook on low.'),
          ...inSection('Stove top', 'Simmer.'),
          ...inSection('Oven Instructions', 'Bake.'),
          ...inSection('Air-fryer', 'Air fry.'),
          ...inSection('Grilling', 'Grill.'),
          ...inSection('Smoker', 'Smoke.'),
          ...inSection('Sous Vide', 'Cook in the water bath.'),
          ...inSection('Microwave', 'Microwave.'),
          ...inSection('Dutch Oven', 'Braise.'),
        ]
        expect(namesOf(steps)).toEqual([
          'Instant Pot',
          'Pressure cooker',
          'Slow cooker',
          'Stovetop',
          'Oven',
          'Air fryer',
          'Grill',
          'Smoker',
          'Sous vide',
          'Microwave',
          'Dutch oven',
        ])
      })

      it('names a method another is an alternative to by the method alone', () => {
        const steps = [
          ...inSection('Slow Cooker', 'Cook on low.'),
          ...inSection('Alternate Method: Instant Pot', 'Pressure cook.'),
        ]
        expect(namesOf(steps)).toEqual(['Slow cooker', 'Instant Pot'])
      })

      it('names methods that would share a name by their headings', () => {
        const steps = [
          ...inSection('Charcoal grill', 'Light the coals.'),
          ...inSection('Gas grill', 'Heat to high.'),
        ]
        expect(namesOf(steps)).toEqual(['Charcoal grill', 'Gas grill'])
      })

      it('numbers a name still shared', () => {
        const steps = [
          ...inSection('Oven', 'Bake 20 minutes.'),
          ...inSection('Stovetop', 'Simmer 20 minutes.'),
          ...inSection('OVEN:', 'Bake 10 more minutes.'),
        ]
        expect(namesOf(steps)).toEqual(['Oven', 'Stovetop', 'Oven 2'])
      })

      it('puts a heading that says more in sentence case', () => {
        const steps = [
          ...inSection('FOR THE INSTANT POT (SLOW COOKER FUNCTION)', 'Add.'),
          ...inSection('Smoker Or Grill', 'Smoke.'),
        ]
        expect(namesOf(steps)).toEqual([
          'Instant Pot (slow cooker function)',
          'Smoker or grill',
        ])
      })

      it('names a method by the way it says, beside a pot it says to use', () => {
        const steps = [
          ...inSection('Stovetop Or Dutch Oven', 'Simmer.'),
          ...inSection('Smoker (Low And Slow)', 'Smoke.'),
        ]
        expect(namesOf(steps)).toEqual(['Stovetop', 'Smoker'])
      })

      it('keeps the names of brands and of the Dutch capitalised', () => {
        const steps = [
          ...inSection('NINJA FOODI OR AIR FRYER', 'Air crisp.'),
          ...inSection('crock-pot chili', 'Cook on low.'),
          ...inSection('Stovetop Or Dutch Oven Chili', 'Simmer.'),
        ]
        expect(namesOf(steps)).toEqual([
          'Ninja Foodi or air fryer',
          'Crock-Pot chili',
          'Stovetop or Dutch oven chili',
        ])
      })

      it('keeps abbreviations and the Instant Pot capitalised', () => {
        const steps = [
          ...inSection('instant pot BBQ chicken', 'Pressure cook.'),
          ...inSection('Stovetop', 'Simmer.'),
        ]
        expect(namesOf(steps)).toEqual(['Instant Pot BBQ chicken', 'Stovetop'])
      })
    })
  })

  describe('methodInTitle', () => {
    it('finds the method a title names', () => {
      const found = methods('Stovetop', 'Slow cooker', 'Instant Pot')
      expect(methodInTitle('Instant Pot Chili', found)).toBe(found[2])
    })

    it('finds the method a title names first', () => {
      const found = methods('Instant Pot', 'Slow cooker')
      expect(
        methodInTitle('Slow Cooker (or Instant Pot) Chicken Curry', found),
      ).toBe(found[1])
    })

    it('finds a method named the same way before one of its kind', () => {
      const found = methods('Charcoal grill', 'Gas grill')
      expect(methodInTitle('Gas Grill Burgers', found)).toBe(found[1])
    })

    it('finds a method of the kind a title names', () => {
      const found = methods('Air fryer', 'Oven')
      expect(methodInTitle('Crispy Baked Wings', found)).toBe(found[1])
    })

    it('reads a method by its section too', () => {
      const found = [
        { name: 'Instant Pot', section: 'Instant Pot' },
        { name: 'Oven', section: 'Baked in the oven' },
      ]
      expect(methodInTitle('Baked Ziti', found)).toBe(found[1])
    })

    it('finds a method named the same way by its section', () => {
      const found = [
        { name: 'Grill', section: 'Charcoal grill' },
        { name: 'Grill 2', section: 'Gas grill' },
      ]
      expect(methodInTitle('Gas Grill Burgers', found)).toBe(found[1])
    })

    it('takes an Instant Pot recipe for a pressure cooker one', () => {
      const found = methods('Slow cooker', 'Pressure cooker')
      expect(methodInTitle('Black Bean Soup | Instant Pot', found)).toBe(
        found[1],
      )
    })

    it('finds nothing when the title names none of them', () => {
      expect(
        methodInTitle('Weeknight Lentil Soup', methods('Instant Pot', 'Oven')),
      ).toBeUndefined()
      expect(
        methodInTitle('Grilled Cheese', methods('Instant Pot', 'Oven')),
      ).toBeUndefined()
    })
  })
})
