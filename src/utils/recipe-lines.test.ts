import {
  groupIngredients,
  hasSeveralLines,
  ingredientsFromText,
  isAfterStepsHeading,
  isStepHeadingLine,
  sectionName,
  sentencesOf,
  splitMethod,
  splitNumberedMethod,
  splitStep,
  stepsFromText,
} from './recipe-lines'

// Apple Cider Chicken's method, which its page gives as one paragraph
const APPLE_CIDER_CHICKEN = [
  'Heat oil and 1 tablespoon butter in a skillet over medium-high heat.',
  'Season the chicken breasts with salt and pepper, add to pan and sear until golden, about 4 minutes each side.',
  'Remove chicken from pan, and set aside.',
  'Add remaining butter and onion, apple, garlic, thyme and bay leaves.',
  'Saute until apple begins to get color and onions soften, about 6 minutes.',
  'Add flour and stir 2 to 3 minutes.',
  'Nestle chicken back into pan, add cider, bring to a boil, reduce to a simmer and cover.',
  'Cook until chicken is cooked through, about 12 minutes.',
].join(' ')

// Sentences long enough not to be taken as asides, none of them ending a
// part of the method
const ADD_HERBS =
  'Add the peppercorns, the parsley stalks, the thyme and a good pinch of flaky sea salt to the pot.'
const SKIM =
  'Skim off any grey foam that rises to the surface with a large metal spoon and throw it away.'
const PUT_IN_POT =
  'Put the chicken, onion and carrots in a large heavy pot with the bay leaves.'
const POUR_WATER =
  'Pour in enough cold water to cover everything by about two inches or so.'
const SEASON =
  'Season everything well with salt and plenty of freshly ground black pepper.'
// One that ends a part of the method, with a time
const BROWN =
  'Brown the chicken pieces in the oil in a wide pan over a high heat for 6 to 8 minutes.'

// The steps a paragraph of these sentences splits into
const stepsOf = (...sentences: string[]) => splitStep(sentences.join(' ')).parts

// A line without Markdown's bold around it
const unbold = (line: string) => line.replace(/^\*\*(.*)\*\*$/, '$1')

describe('utils/recipe-lines', () => {
  describe('ingredientsFromText', () => {
    it('splits each line into its amount and ingredient', () => {
      expect(
        ingredientsFromText('2 cups flour\n1 tsp salt\nsalt to taste'),
      ).toEqual([
        { quantity: '2 cups', name: 'flour' },
        { quantity: '1 tsp', name: 'salt' },
        { quantity: '', name: 'salt to taste' },
      ])
    })

    it('turns headings into sections for the lines after them', () => {
      expect(
        ingredientsFromText(
          '500 g pasta\nFor the sauce:\n2 tbsp butter\nSAUCE\n1 cup cream',
        ),
      ).toEqual([
        { quantity: '500 g', name: 'pasta' },
        { quantity: '2 tbsp', name: 'butter', section: 'For the sauce' },
        { quantity: '1 cup', name: 'cream', section: 'SAUCE' },
      ])
    })

    it('reads a list typed all in capitals as ingredients, not headings', () => {
      expect(
        ingredientsFromText(
          '2 CUPS FLOUR\n1 TSP SALT\nPEPPER\n3 EGGS\nSALT AND PEPPER TO TASTE',
        ),
      ).toEqual([
        { quantity: '2 CUPS', name: 'FLOUR' },
        { quantity: '1 TSP', name: 'SALT' },
        { quantity: '', name: 'PEPPER' },
        { quantity: '3', name: 'EGGS' },
        { quantity: '', name: 'SALT AND PEPPER TO TASTE' },
      ])
    })

    it('keeps a heading that nothing follows, as an ingredient', () => {
      expect(
        ingredientsFromText('2 cups flour\nMSG\nFor the sauce:\nTo serve'),
      ).toEqual([
        { quantity: '2 cups', name: 'flour' },
        { quantity: '', name: 'MSG' },
        { quantity: '', name: 'For the sauce:' },
        { quantity: '', name: 'To serve' },
      ])
    })

    it('still drops headings nothing follows in what’s imported', () => {
      expect(groupIngredients(['2 cups flour', 'MSG'])).toEqual([
        { text: '2 cups flour' },
      ])
      expect(groupIngredients(['SAUCE', '1 CUP CREAM'])).toEqual([
        { text: '1 CUP CREAM', section: 'SAUCE' },
      ])
    })

    it.each([
      ['Ingredients\n2 cups flour'],
      ['INGREDIENTS\n2 cups flour'],
      ['Ingredients:\n2 cups flour'],
      ['### Ingredients\n2 cups flour'],
      ['**Ingredients**\n2 cups flour'],
    ])('leaves out the list’s own title in %p', text => {
      expect(ingredientsFromText(text)).toEqual([
        { quantity: '2 cups', name: 'flour' },
      ])
    })

    it.each([
      ['**For the sauce:**'],
      ['**For the sauce**:'],
      ['__Sauce__'],
      ['- **For the sauce**'],
      ['## Sauce'],
    ])('reads Markdown’s %p as a heading', heading => {
      const [{ section }] = ingredientsFromText(`${heading}\n2 tbsp butter`)
      expect(section).toMatch(/^(?:For the sauce|Sauce)$/)
    })

    it('puts lines before any heading in the section they’re added to', () => {
      expect(
        ingredientsFromText('1 lemon\nTo serve\n1 sprig mint', 'For the cake'),
      ).toEqual([
        { quantity: '1', name: 'lemon', section: 'For the cake' },
        { quantity: '1 sprig', name: 'mint', section: 'To serve' },
      ])
    })

    it.each([
      ['- 2 eggs', '2', 'eggs'],
      ['• 2 eggs', '2', 'eggs'],
      ['* 2 eggs', '2', 'eggs'],
      ['1. 2 eggs', '2', 'eggs'],
      ['1) 2 eggs', '2', 'eggs'],
      ['12. pinch of salt', '', 'pinch of salt'],
      ['● 2 eggs', '2', 'eggs'],
      ['◦ 2 eggs', '2', 'eggs'],
      ['▪ 2 eggs', '2', 'eggs'],
      ['■ 2 eggs', '2', 'eggs'],
      ['○ 2 eggs', '2', 'eggs'],
      ['➤ 2 eggs', '2', 'eggs'],
      ['► 2 eggs', '2', 'eggs'],
      ['✓ 2 eggs', '2', 'eggs'],
      ['✔️ 2 eggs', '2', 'eggs'],
      ['‐ 2 eggs', '2', 'eggs'],
      ['o\t2 eggs', '2', 'eggs'],
      ['§\t2 eggs', '2', 'eggs'],
      ['- [ ] 2 eggs', '2', 'eggs'],
      ['* [x] 2 eggs', '2', 'eggs'],
    ])('drops the bullet from %p', (line, quantity, name) => {
      expect(ingredientsFromText(line)).toEqual([{ quantity, name }])
    })

    it('keeps words that start like a bullet', () => {
      expect(ingredientsFromText('onion\norange zest')).toEqual([
        { quantity: '', name: 'onion' },
        { quantity: '', name: 'orange zest' },
      ])
    })

    it('keeps an amount that looks like a list number', () => {
      expect(
        ingredientsFromText('1.5 kg potatoes\n1 (15 oz) can beans'),
      ).toEqual([
        { quantity: '1.5 kg', name: 'potatoes' },
        { quantity: '1 (15 oz) can', name: 'beans' },
      ])
    })

    it('skips empty lines, and lines that were only a bullet', () => {
      expect(ingredientsFromText('\n2 eggs\r\n\n  \n-\n1 cup milk\n')).toEqual([
        { quantity: '2', name: 'eggs' },
        { quantity: '1 cup', name: 'milk' },
      ])
    })

    it('reads dictated lines', () => {
      expect(ingredientsFromText('two cups flour\none teaspoon salt')).toEqual([
        { quantity: '', name: 'two cups flour' },
        { quantity: '', name: 'one teaspoon salt' },
      ])
    })
  })

  describe('stepsFromText', () => {
    it('makes each line a step, without its number or bullet', () => {
      expect(
        stepsFromText(
          '1. Heat the oven.\n2) Mix the flour.\nStep 3: Knead.\nSTEP 4 - Rest.\n• Bake.',
        ),
      ).toEqual([
        { text: 'Heat the oven.' },
        { text: 'Mix the flour.' },
        { text: 'Knead.' },
        { text: 'Rest.' },
        { text: 'Bake.' },
      ])
    })

    it.each([
      ['◦ Heat the oven.\n◦ Bake.'],
      ['● Heat the oven.\n● Bake.'],
      ['o\tHeat the oven.\no\tBake.'],
      ['- [ ] Heat the oven.\n- [x] Bake.'],
      ['✓ Heat the oven.\n➤ Bake.'],
    ])('drops the bullets from %p', text => {
      expect(stepsFromText(text)).toEqual([
        { text: 'Heat the oven.' },
        { text: 'Bake.' },
      ])
    })

    it.each([
      ['Method\n1. Heat the oven.\n2. Bake.'],
      ['Instructions:\n1. Heat the oven.\n2. Bake.'],
      ['### Directions\nHeat the oven.\nBake.'],
      ['**Steps**\nHeat the oven.\nBake.'],
    ])('leaves out the list’s own title in %p', text => {
      expect(stepsFromText(text)).toEqual([
        { text: 'Heat the oven.' },
        { text: 'Bake.' },
      ])
    })

    it('splits a numbered paragraph pasted with its title', () => {
      expect(
        stepsFromText('Method\n1. Heat the oven. 2. Mix the flour.'),
      ).toEqual([{ text: 'Heat the oven.' }, { text: 'Mix the flour.' }])
    })

    it('keeps numbers that are part of the step', () => {
      expect(stepsFromText('350 degrees for 1 hour.\n2.5 cups go in.')).toEqual(
        [{ text: '350 degrees for 1 hour.' }, { text: '2.5 cups go in.' }],
      )
    })

    it('splits a single paragraph on its own numbering', () => {
      expect(
        stepsFromText(
          '1. Heat the oven. 2. Mix the flour. 3. Bake for 20 min.',
        ),
      ).toEqual([
        { text: 'Heat the oven.' },
        { text: 'Mix the flour.' },
        { text: 'Bake for 20 min.' },
      ])
    })

    it('splits a long paragraph into steps', () => {
      expect(stepsFromText(APPLE_CIDER_CHICKEN, 'Chicken')).toHaveLength(3)
      expect(stepsFromText(`1. ${APPLE_CIDER_CHICKEN}`)[0].text).toMatch(
        /^Heat oil/,
      )
    })

    it('leaves a single step whole', () => {
      expect(stepsFromText('1. Heat the oven. Then mix.')).toEqual([
        { text: 'Heat the oven. Then mix.' },
      ])
    })

    it('skips empty lines and numbers on their own line', () => {
      expect(stepsFromText('Step 1\nHeat the oven.\n\n2.\nBake.\n')).toEqual([
        { text: 'Heat the oven.' },
        { text: 'Bake.' },
      ])
    })

    describe('with headings', () => {
      it('makes a way to cook the section of the steps after it', () => {
        expect(
          stepsFromText(
            'Instant Pot:\nPressure cook 10 minutes.\nStovetop:\nSimmer 40 minutes.',
          ),
        ).toEqual([
          { text: 'Pressure cook 10 minutes.', section: 'Instant Pot' },
          { text: 'Simmer 40 minutes.', section: 'Stovetop' },
        ])
      })

      it('takes a way to cook without a colon for one', () => {
        expect(
          stepsFromText(
            'Stovetop method\nSimmer gently.\nSlow Cooker Version\nCook on low.',
          ),
        ).toEqual([
          { text: 'Simmer gently.', section: 'Stovetop method' },
          { text: 'Cook on low.', section: 'Slow Cooker Version' },
        ])
      })

      it('takes the headings ingredients have, in capitals or Markdown', () => {
        expect(
          stepsFromText(
            '- For the glaze:\nWhisk the sugar.\nSAUCE\nSimmer the cream.\n## Topping\nScatter the nuts.',
          ),
        ).toEqual([
          { text: 'Whisk the sugar.', section: 'For the glaze' },
          { text: 'Simmer the cream.', section: 'SAUCE' },
          { text: 'Scatter the nuts.', section: 'Topping' },
        ])
      })

      it('puts the steps before any heading in the section they’re added to', () => {
        expect(
          stepsFromText(
            'Rinse the lentils.\nInstant Pot:\nPressure cook.',
            'Prep',
          ),
        ).toEqual([
          { text: 'Rinse the lentils.', section: 'Prep' },
          { text: 'Pressure cook.', section: 'Instant Pot' },
        ])
      })

      it.each([
        ['a sentence in capitals', 'STIR WELL.'],
        ['a sentence in bold', '**Do not overmix.**'],
        ['a sentence starting "To"', 'To serve, top with herbs'],
        ['a step with a way’s label', 'Instant Pot: pressure cook on high'],
      ])('leaves %s as a step', (_, line) => {
        expect(stepsFromText(`${line}\nServe.`)).toEqual([
          { text: unbold(line) },
          { text: 'Serve.' },
        ])
      })

      it('leaves steps typed without a full stop that mention a way to cook as steps', () => {
        const steps = [
          'Line a baking sheet with parchment',
          'Roast the vegetables for 25 minutes',
          'Remove from the oven',
          'Grill chicken until cooked through',
          'Serve.',
        ]

        expect(stepsFromText(steps.join('\n'))).toEqual(
          steps.map(text => ({ text })),
        )
      })

      it('takes none in capitals in steps typed all in capitals', () => {
        expect(
          stepsFromText('HEAT THE OVEN\nBAKE UNTIL GOLDEN, ABOUT 20 MINUTES.'),
        ).toEqual([
          { text: 'HEAT THE OVEN' },
          { text: 'BAKE UNTIL GOLDEN, ABOUT 20 MINUTES.' },
        ])
      })

      it('leaves a heading no step follows as a step', () => {
        expect(stepsFromText('Simmer.\nInstant Pot:')).toEqual([
          { text: 'Simmer.' },
          { text: 'Instant Pot:' },
        ])
      })

      it('splits a long paragraph under one heading into steps in its section', () => {
        const steps = stepsFromText(`Stovetop:\n${APPLE_CIDER_CHICKEN}`)

        expect(steps).toHaveLength(3)
        expect(steps.every(({ section }) => section === 'Stovetop')).toBe(true)
      })
    })

    it('puts the steps in the section they’re added to', () => {
      expect(stepsFromText('Whisk.\nPour.', 'Dressing')).toEqual([
        { text: 'Whisk.', section: 'Dressing' },
        { text: 'Pour.', section: 'Dressing' },
      ])
    })
  })

  it.each([
    ['one line', 'flour', false],
    ['one line and a newline', 'flour\n', false],
    ['empty lines around one', '\n\nflour\n  \n', false],
    ['two lines', 'flour\nsalt', true],
  ])('says whether %s has several lines', (_, text, several) => {
    expect(hasSeveralLines(text)).toBe(several)
  })

  it.each([
    ['For the glaze:', true],
    ['TO SERVE', true],
    ['SPICE PASTE', true],
    ['Stovetop method', true],
    ['Stir well.', false],
    ['Remove from the oven', false],
    ['To serve, top with herbs', false],
    ['Slow cooker: cook on low', false],
  ])(
    'says whether a line among steps, “%s”, is their heading',
    (line, heading) => {
      expect(isStepHeadingLine(line)).toBe(heading)
    },
  )

  describe('splitStep', () => {
    it('splits a paragraph on its own numbering, with “.” or “)”', () => {
      expect(
        splitStep(
          'Warm the oil. Add the garlic. 2) Add the tomatoes. 3) Transfer to a bowl.',
        ),
      ).toEqual({
        parts: [
          'Warm the oil. Add the garlic.',
          'Add the tomatoes.',
          'Transfer to a bowl.',
        ],
        guessed: false,
      })
      expect(splitStep('1. Heat the oven.2. Mix the flour.').parts).toEqual([
        'Heat the oven.',
        'Mix the flour.',
      ])
      expect(
        splitStep('1. Heat the oven. 2. Mix the flour. 3. Bake for 20 min.')
          .parts,
      ).toEqual(['Heat the oven.', 'Mix the flour.', 'Bake for 20 min.'])
    })

    it.each([
      ['amounts and times', 'Bake 2 to 3 minutes. Add 2. Then 4 cups.'],
      ['numbers that don’t count up', '1. Heat the oven. 3. Bake.'],
    ])('doesn’t take %s for its numbering', (_, text) => {
      expect(splitStep(text)).toEqual({ parts: [text], guessed: false })
      expect(splitNumberedMethod([{ text }])).toEqual([{ text }])
    })

    it('leaves no bracket behind from numbers in brackets', () => {
      expect(
        splitStep('(1) Heat the oil in a pan. (2) Add the garlic.').parts,
      ).toEqual(['Heat the oil in a pan.', 'Add the garlic.'])
    })

    it('splits Apple Cider Chicken’s paragraph into its three steps', () => {
      expect(splitStep(APPLE_CIDER_CHICKEN)).toEqual({
        parts: [
          'Heat oil and 1 tablespoon butter in a skillet over medium-high heat. Season the chicken breasts with salt and pepper, add to pan and sear until golden, about 4 minutes each side. Remove chicken from pan, and set aside.',
          'Add remaining butter and onion, apple, garlic, thyme and bay leaves. Saute until apple begins to get color and onions soften, about 6 minutes. Add flour and stir 2 to 3 minutes.',
          'Nestle chicken back into pan, add cider, bring to a boil, reduce to a simmer and cover. Cook until chicken is cooked through, about 12 minutes.',
        ],
        guessed: true,
      })
    })

    it('leaves a short paragraph whole', () => {
      const text =
        'Heat the oil in a wide pan for 2 minutes. Add the onion and cook until it is soft, about 5 minutes. Stir in the tomatoes and simmer for 10 minutes.'

      expect(splitStep(text)).toEqual({ parts: [text], guessed: false })
    })

    it('leaves a paragraph under 250 characters whole', () => {
      const text = [
        BROWN,
        ADD_HERBS,
        'Stir in the chopped parsley and serve it hot.',
      ].join(' ')
      expect(text.length).toBeLessThan(250)

      expect(splitStep(text)).toEqual({ parts: [text], guessed: false })
    })

    it('leaves a long paragraph of two sentences whole', () => {
      const text = [
        'Brown the chicken pieces in the hot oil in a wide heavy pan over a high heat, a few at a time so they colour well rather than steam, for 6 to 8 minutes.',
        'Stir the onions, the garlic, the sliced peppers and the paprika into the fat left in the pan, then pour in the stock and the tomatoes and bring it all up to a simmer.',
      ].join(' ')

      expect(splitStep(text).parts).toEqual([text])
    })

    it('splits sentences glued together, grouped into steps', () => {
      expect(
        splitStep(
          'Brown the chicken pieces in the hot oil in a wide heavy pan over a high heat, a few at a time so they colour well rather than steam, for 6 to 8 minutes.Stir the onions, the garlic, the sliced peppers and the paprika into the fat left in the pan, then pour in the stock and the tomatoes and bring it all up to a simmer.',
        ).parts,
      ).toHaveLength(2)
      expect(
        splitStep(
          'Heat the oil in a large heavy pan over a medium heat for 2 minutes.Add the onion and the celery and cook them gently with a good pinch of salt.Stir in the garlic and the smoked paprika until fragrant.Add the tomatoes and the stock and simmer for 20 minutes.Season well and serve with plenty of warm crusty bread.',
        ).parts,
      ).toEqual([
        'Heat the oil in a large heavy pan over a medium heat for 2 minutes.',
        'Add the onion and the celery and cook them gently with a good pinch of salt. Stir in the garlic and the smoked paprika until fragrant.',
        'Add the tomatoes and the stock and simmer for 20 minutes. Season well and serve with plenty of warm crusty bread.',
      ])
    })

    it('keeps sentences glued together in one step when they read as one', () => {
      const text =
        'Put the chicken thighs, the sliced onions, the crushed garlic, the strips of pepper, the coriander stalks, the grated ginger, the cumin and a good splash of olive oil into a large roasting tin and toss everything together well with your hands.The skin should end up evenly coated in the spices and the oil all over, with no dry patches left anywhere on it.'

      expect(splitStep(text).parts).toEqual([text])
    })

    it.each([
      ['a time', BROWN],
      [
        'hours',
        'Simmer the stock very gently with the lid half on for about 1 1/2 hours.',
      ],
      [
        'until',
        'Brown the chicken pieces in the hot oil in a wide pan over a high heat until golden.',
      ],
      [
        'setting it aside',
        'Brown the chicken pieces in the hot oil in a wide pan, then set the browned chicken aside.',
      ],
      [
        'each side',
        'Sear the chicken pieces in the hot oil in a wide pan, turning them to brown each side.',
      ],
      [
        'letting it stand',
        'Pour the hot brine over the chicken pieces in a large bowl and let it stand.',
      ],
      [
        'transferring it',
        'Lift the chicken pieces out of the pan with tongs and transfer them to a warm plate.',
      ],
      [
        'removing something',
        'Lift the chicken out of the pot with a pair of tongs and remove the skin and bones.',
      ],
      [
        'draining it',
        'Tip the cooked potatoes into a large colander in the sink and leave them to drain.',
      ],
      [
        'cooling it',
        'Spread the toasted nuts out on a large baking tray in a single layer to cool.',
      ],
      [
        'letting it rest',
        'Lift the roast chicken onto a warm board, cover it loosely with foil and let it rest.',
      ],
    ])('ends a step after %s', (_, ending) => {
      expect(stepsOf(ending, ADD_HERBS, SKIM)).toEqual([
        ending,
        `${ADD_HERBS} ${SKIM}`,
      ])
    })

    it.each([
      'Meanwhile, bring a large pan of well salted water to the boil for the noodles.',
      'In a separate bowl, whisk the eggs with the cream and a little grated nutmeg.',
      'To serve, spoon the broth into warm bowls and scatter over the chopped parsley.',
      'In a small bowl, mix the cornflour with a splash of cold water to a paste.',
      'In the same pan, fry the onions in the chicken fat until they are soft.',
      'In another bowl, beat the egg yolks with the sugar until pale and thick.',
      'While the stock simmers, roast the bones in a hot oven until they are dark.',
      'When the stock is ready, strain it through a fine sieve into a clean pan.',
      'Once the stock has cooled, lift off the layer of fat that sets on top.',
      'After an hour, lift out the chicken and pull the meat from the bones.',
      'For the dumplings, rub the butter into the flour with your fingertips.',
      // These start with a verb, but more surely start a step than most
      'Preheat the oven to 200°C and line a large baking tray with parchment.',
      'Return the shredded chicken to the pot with the noodles and the peas.',
      'Heat a little oil in a frying pan and fry the bacon until it is crisp.',
      'Bring the stock back to the boil and drop in the noodles and the peas.',
    ])('starts a step at a new part of the method: %p', next => {
      expect(stepsOf(PUT_IN_POT, POUR_WATER, ADD_HERBS, next)).toEqual([
        `${PUT_IN_POT} ${POUR_WATER} ${ADD_HERBS}`,
        next,
      ])
    })

    it('starts a step with a verb after one ends, but not other words', () => {
      const notVerb =
        'The skin should be a deep golden brown and crisp all over by the time it is ready.'

      expect(stepsOf(BROWN, ADD_HERBS, SKIM)).toHaveLength(2)
      expect(stepsOf(BROWN, notVerb, SKIM)).toHaveLength(1)
    })

    it('keeps a sentence that finishes the step with it', () => {
      const remove =
        'Remove the pan from the heat and stir in the butter, a cube at a time, until glossy.'

      expect(stepsOf(BROWN, remove, SKIM)).toEqual([`${BROWN} ${remove}`, SKIM])
    })

    it.each([
      'Transfer the browned pieces to a plate lined with kitchen paper.',
      'Set aside on a warm plate, loosely covered with a sheet of foil.',
      'Drain off all but a tablespoon of the fat left in the pan.',
      'Let them cool on the plate while you make the sauce in the pan.',
      'Cover the pan with a lid and leave it off the heat for 5 minutes.',
    ])('keeps %p with the step it finishes', finish => {
      expect(stepsOf(BROWN, finish, SKIM, ADD_HERBS)[0]).toBe(
        `${BROWN} ${finish}`,
      )
    })

    it('keeps a short sentence with the step before it', () => {
      expect(stepsOf(BROWN, 'Stir in the peas.', ADD_HERBS, SKIM)).toHaveLength(
        1,
      )
    })

    it('keeps an aside in brackets with the step before it', () => {
      const aside =
        '(Brown them in two batches if the pan is small, so they fry rather than steam.)'

      expect(stepsOf(BROWN, aside, ADD_HERBS, SKIM)).toHaveLength(1)
    })

    it('keeps an aside with the step before it, however long that is', () => {
      const roast = [
        'Put the chicken thighs, onions, garlic and peppers in a large roasting tin with the olive oil and toss well.',
        'Scatter over the cumin, smoked paprika and dried oregano and season well with salt and pepper.',
        'Pour in the stock and the chopped tomatoes and stir everything together so it is evenly coated.',
        'Roast in the hot oven, turning the chicken once halfway through, for about 45 minutes.',
        '(Stir the vegetables now and then so the ones at the edges of the tin do not catch.)',
      ].join(' ')
      const serve = 'Scatter over the coriander and serve with rice.'

      expect(stepsOf(roast, serve)).toEqual([roast, serve])
    })

    it('gives a short step the next sentence too', () => {
      expect(
        stepsOf(
          'Heat the oil in a wide pan for 2 minutes.',
          ADD_HERBS,
          SKIM,
          SEASON,
        ),
      ).toHaveLength(1)
    })

    it('ends a step of four sentences sooner', () => {
      const steps = [
        'Put the chicken and onion in a large heavy pot with the bay leaves.',
        'Pour in enough cold water to cover everything by an inch.',
        'Add the peppercorns, parsley stalks and a pinch of salt.',
        'Skim off any grey foam that rises to the surface.',
      ]

      expect(stepsOf(...steps, SEASON)).toEqual([steps.join(' '), SEASON])
    })

    it('ends a long step sooner', () => {
      const long =
        'Put the chicken thighs, the sliced onions, the crushed garlic cloves, the strips of red and yellow pepper, the chopped fresh coriander stalks, the grated ginger, the ground cumin, the smoked paprika, the dried oregano, the chilli flakes, the tomato purée and a generous splash of good olive oil into a large roasting tin and toss everything together well with your hands.'

      expect(stepsOf(long, ADD_HERBS, SKIM)).toEqual([
        long,
        `${ADD_HERBS} ${SKIM}`,
      ])
    })

    it('doesn’t take chilli for chilling', () => {
      const chilli =
        'Stir the chilli flakes and the garlic into the warm oil in the pan.'

      expect(stepsOf(chilli, ADD_HERBS, SKIM)).toHaveLength(1)
      expect(
        stepsOf(
          'Stir the whipped cream gently into the custard and chill it in the fridge.',
          ADD_HERBS,
          SKIM,
        ),
      ).toHaveLength(2)
    })

    it('keeps a short last step, like “Serve.”, with the one before', () => {
      expect(
        stepsOf(
          PUT_IN_POT,
          POUR_WATER,
          ADD_HERBS,
          'Simmer the stock very gently with the lid half on for 2 hours.',
          'Serve with rice.',
        ),
      ).toHaveLength(1)
    })
  })

  describe('sentencesOf', () => {
    it.each([
      ['Add 1 tsp. salt and 2 tbsp. oil. Stir well.', 2],
      ['Add 1 tsp. Stir well.', 2],
      ['Use 8 oz. cream cheese, softened. Beat until smooth.', 2],
      ['Season with 1 lb. ground beef (approx. 2 cups). Cook 5 min. Drain.', 3],
      ['Cook about 30 mins. (Stir the onions often.) Add the wine.', 3],
      ['Preheat oven to 350°F. Grease a 9-by-13-inch pan. Bake.', 3],
      ['Bake in a preheated 400°F. oven for 35 minutes. Cool.', 2],
      ['Preheat oven to 350 F. Grease the pan.', 2],
      ['Heat to 400 degrees F. Combine the flour.', 2],
      ['Heat to 190 degrees C. Butter the tin.', 2],
      ['Heat to 275˚F. Grease the pan.', 2],
      ['Heat to 400ºF. Grease the pan.', 2],
      ['Add 1.5 cups stock. Simmer.', 2],
      ['Pour in the Dr. Pepper and stir. Add the St. Germain. Serve.', 3],
      ['Use a No. 2 cookie scoop. Bake.', 2],
      [
        'Add herbs (e.g. Parsley, dill) and toss. Use cream, i.e. Heavy cream. Serve.',
        3,
      ],
      ['Homemade vs. Store-bought both work. Serve.', 2],
      ['Pipe rosettes with a No. M1 star tip. Chill until firm.', 2],
      ['Add soft herbs, e.g. Basil and mint, at the end. Serve.', 2],
      ['Simmer for approx. Twenty minutes. Serve.', 2],
      ['Add the onions (they should sizzle. If not, wait). Cook.', 2],
      ['Whisk until it reads "ribbon." Fold in flour.', 2],
      ['Stir in the herbs.Remove from heat.', 2],
      ['Inspired by Julia Child. J. Child used butter. Serve.', 3],
      ['Add 2 Tbsp. butter; toss until melted. Serve.', 2],
      ['Bake 20 minutes. 2 more minutes if needed.', 1],
    ])('reads %p as %p sentences', (text, count) => {
      expect(sentencesOf(text)).toHaveLength(count)
    })

    it('ends sentences after closing quotes and brackets', () => {
      expect(
        sentencesOf('Whisk until it reads "ribbon." (It takes a while.) Fold.'),
      ).toEqual([
        'Whisk until it reads "ribbon."',
        '(It takes a while.)',
        'Fold.',
      ])
    })
  })

  describe('splitMethod', () => {
    it('splits a method of one step into steps in its section', () => {
      expect(
        splitMethod([{ text: APPLE_CIDER_CHICKEN, section: 'Chicken' }]),
      ).toEqual({
        steps: [
          expect.objectContaining({ section: 'Chicken' }),
          expect.objectContaining({ section: 'Chicken' }),
          expect.objectContaining({ section: 'Chicken' }),
        ],
        guessed: true,
      })
    })

    it('leaves a method of several steps as its author split it', () => {
      const steps = [{ text: APPLE_CIDER_CHICKEN }, { text: 'Serve.' }]

      expect(splitMethod(steps)).toEqual({ steps, guessed: false })
    })

    it('says a split on the method’s own numbering isn’t a guess', () => {
      expect(splitMethod([{ text: '1. Heat the oven. 2. Bake.' }])).toEqual({
        steps: [{ text: 'Heat the oven.' }, { text: 'Bake.' }],
        guessed: false,
      })
    })
  })

  describe('splitNumberedMethod', () => {
    it('splits a method of one step on its own numbering only', () => {
      expect(
        splitNumberedMethod([{ text: '1. Heat the oven. 2) Bake.' }]),
      ).toEqual([{ text: 'Heat the oven.' }, { text: 'Bake.' }])
      expect(splitNumberedMethod([{ text: APPLE_CIDER_CHICKEN }])).toEqual([
        { text: APPLE_CIDER_CHICKEN },
      ])
    })
  })

  describe('isAfterStepsHeading', () => {
    it.each([
      'Notes',
      'Recipe Notes:',
      'Tips',
      'Storage',
      'Make-ahead tips',
      'Variations',
      'Substitutions and swaps',
      'Serving suggestions',
      'Equipment',
      'Tools',
      'Tool:',
      'FAQ',
      'Nutrition facts',
      'Nutritional Information (per serving)',
      'Storage Instructions',
      'Reheating instructions',
      'You might also like',
    ])('knows %p comes after the steps', heading => {
      expect(isAfterStepsHeading(heading)).toBe(true)
    })

    it.each(['For the glaze', 'To serve', 'Sauce', 'Notes on the sauce'])(
      'knows %p is a group of steps',
      heading => {
        expect(isAfterStepsHeading(heading)).toBe(false)
      },
    )
  })

  describe('sectionName', () => {
    it.each([
      ['FOR THE COOKIES', 'For the cookies'],
      ['For the sauce:', 'For the sauce'],
      ['Dry ingredients ', 'Dry ingredients'],
      ['TO SERVE :', 'To serve'],
    ])('names %p as %p', (heading, name) => {
      expect(sectionName(heading)).toBe(name)
    })
  })
})
