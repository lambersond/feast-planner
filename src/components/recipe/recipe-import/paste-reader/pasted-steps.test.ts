import { cleanLines } from './clean-lines'
import { readSteps, stepsEnd } from './pasted-steps'

const read = (text: string, marked = false, sections: string[] = []) =>
  readSteps(
    [{ list: 'steps', lines: cleanLines(text) }],
    marked,
    new Set(sections),
  )
const textsOf = (text: string, marked?: boolean) =>
  read(text, marked).steps.map(step => step.text)

describe('readSteps', () => {
  it.each([
    [
      'an end line',
      '1. Mix it.\n2. Bake it.\nEnd of recipe\nAnything at all.',
      2,
    ],
    ['a Title label', '1. Mix it.\nTitle: Another Cake', 1],
    [
      'a rule with no steps after it',
      '1. Mix it.\n2. Bake it.\n---\nSome words.',
      2,
    ],
    ['an after-steps heading', '1. Mix it.\n## Notes\nUse cold butter.', 1],
    ['a note line', '1. Mix it.\nTip: Use cold butter.', 1],
    ['a Still missing title', '1. Mix it.\nStill missing:\n- pan size', 1],
    ['a time label', '1. Mix it.\n2. Bake it.\nTotal time: 45 minutes', 2],
    [
      'an unnumbered line after a blank line, after numbered steps',
      "1. Mix it.\n2. Bake it.\n\nMy grandmother's favourite.",
      2,
    ],
    ['a sign-off', 'Mix it well.\nEnjoy!', 1],
    [
      'a last sign-off in a marked block',
      'Mix it well.\nBake it.\nEnjoy!\n',
      2,
      true,
    ],
    ['a note opener', 'Mix it well.\nBake it.\nThis also works with trout.', 2],
  ])('ends at %s', (_name, text, count, marked = false) => {
    expect(read(text, marked).steps).toHaveLength(count)
  })

  it.each([
    ['a rule between groups of steps', '1. Mix it.\n---\n2. Bake it.', 2],
    [
      'a step that says how long',
      '1. Heat the pan.\nCook: 10 minutes a side.\n2. Serve.',
      3,
    ],
    [
      'a short step that says how long',
      '1. Mix it.\nBake 25 minutes.\nCool completely before cutting.',
      3,
    ],
    [
      'a sign-off in a marked block',
      '1. Mix it.\nEnjoy it warm!\n2. Bake it.',
      3,
    ],
  ])('goes on past %s', (_name, text, count) => {
    expect(read(text, true).steps).toHaveLength(count)
  })

  it('goes on past a step that starts as a note does, when steps follow it', () => {
    expect(
      textsOf(
        'Pat the salmon dry.\nHeat the oil in a skillet.\nYou can now flip the fillets.\nBaste with the butter for 2 minutes.\nThis also works with trout.',
      ),
    ).toEqual([
      'Pat the salmon dry.',
      'Heat the oil in a skillet.',
      'You can now flip the fillets.',
      'Baste with the butter for 2 minutes.',
    ])
  })

  it('reads what comes after the steps', () => {
    expect(
      read(
        '1. Mix it.\n2. Bake it.\nTotal time: 45 minutes\nThis also works with trout.\n## Tips\nUse cold butter.\nStill missing: pan size\n- oven temperature\n- none\nEnjoy!\n',
      ),
    ).toMatchObject({
      labels: { total: '45 minutes' },
      notes: ['This also works with trout.', 'Use cold butter.'],
      stillMissing: ['pan size', 'oven temperature'],
      dropped: false,
    })
  })

  it.each([
    'If you want, I can also turn this into a printable card.',
    'You can also ask me to convert it to metric!',
    'Hope you enjoy it!',
  ])('leaves out an offer or sign-off after the steps: %p', closing => {
    expect(read(`1. Mix it.\n2. Bake it.\n\n---\n\n${closing}`)).toMatchObject({
      notes: [],
      dropped: false,
    })
  })

  it('drops other text after the steps, and says so', () => {
    expect(read('1. Mix it.\n2. Bake it.\n\n| Calories | 200 |')).toMatchObject(
      {
        dropped: true,
        notes: [],
      },
    )
  })

  it('keeps only time and servings labels after the steps', () => {
    expect(read('1. Mix it.\nServes: 4\nLabels: cake').labels).toEqual({
      servings: '4',
    })
  })

  it.each([
    [
      'a heading joined to its step',
      'For the soup:\n1. Heat the oil.\nFor serving: 2. Ladle into bowls.',
      [
        { text: 'Heat the oil.', section: 'For the soup' },
        { text: 'Ladle into bowls.', section: 'For serving' },
      ],
    ],
    [
      'a heading joined to later steps, without its colon',
      'Make the crust\n\nMix the flour and butter.\nMake the filling 2. Toss the apples. 3. Fill the crust.',
      [
        { text: 'Mix the flour and butter.', section: 'Make the crust' },
        { text: 'Toss the apples.', section: 'Make the filling' },
        { text: 'Fill the crust.', section: 'Make the filling' },
      ],
    ],
    [
      'a heading with no steps under it',
      '1. Mix it.\n2. Bake it.\nFor the glaze:',
      [{ text: 'Mix it.' }, { text: 'Bake it.' }],
    ],
    [
      'Markdown headings with step numbers',
      '### Step 1: Make the dough\n- Mix the flour and yeast.\n### 2. Knead\n- Knead for 8 minutes.',
      [
        { text: 'Mix the flour and yeast.', section: 'Make the dough' },
        { text: 'Knead for 8 minutes.', section: 'Knead' },
      ],
    ],
    [
      'step titles a selection copy left',
      'Step 1: Make the dough\nMix the flour and yeast.\nStep 2: Knead\nKnead for 8 minutes.',
      [
        { text: 'Mix the flour and yeast.', section: 'Make the dough' },
        { text: 'Knead for 8 minutes.', section: 'Knead' },
      ],
    ],
    [
      'numbered steps without their full stops',
      'Step 1: Heat the oven\nStep 2: Bake the bread',
      [{ text: 'Heat the oven' }, { text: 'Bake the bread' }],
    ],
    [
      'a numbered line all in bold',
      '1. **Make the sauce**\n2. Simmer the tomatoes.',
      [{ text: 'Simmer the tomatoes.', section: 'Make the sauce' }],
    ],
    [
      'a short line before a blank line',
      'Assembly\n\n1. Layer the pasta.',
      [{ text: 'Layer the pasta.', section: 'Assembly' }],
    ],
    [
      'a heading in capitals',
      '## TO SERVE\n1. Slice it.',
      [{ text: 'Slice it.', section: 'To serve' }],
    ],
  ])('reads %s', (_name, text, steps) => {
    expect(read(text).steps).toEqual(steps)
  })

  it('reads a short line named as an ingredient section as a heading', () => {
    expect(
      read('Glaze\nWhisk the sugar and milk.', false, ['glaze']).steps,
    ).toEqual([{ text: 'Whisk the sugar and milk.', section: 'Glaze' }])
    expect(textsOf('Glaze\nWhisk the sugar and milk.')).toEqual([
      'Glaze',
      'Whisk the sugar and milk.',
    ])
  })

  it.each([
    [
      'split-paragraph',
      '1. Heat the oven. 2. Mix the flour and eggs. 3. Bake for 20 minutes.',
    ],
    [
      'one-long-step',
      'Mix the flour and eggs. Bake for 20 minutes. Serve it warm.',
    ],
  ])('warns %s', (code, text) => {
    expect(read(text).warnings).toEqual([{ code }])
  })

  it('says when a step is too long', () => {
    expect(read(`1. Mix it.\n2. ${'a'.repeat(4001)}`).long).toBe(true)
  })
})

describe('stepsEnd', () => {
  it('reads to the end when nothing ends the steps', () => {
    expect(stepsEnd(cleanLines('1. Mix it.\n\n2. Bake it.'), false)).toBe(3)
  })
})
