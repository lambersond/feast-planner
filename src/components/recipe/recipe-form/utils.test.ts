import {
  checkLine,
  firstErrorField,
  partsToCheck,
  partsWithErrors,
} from './utils'
import type { ErrorField } from './types'
import type { RecipePart, RecipeWarning } from '../utils/types'
import type { RecipeFormInput } from '@/schemas/recipe-schema'
import type { FieldErrors } from 'react-hook-form'

const wrong = { type: 'custom', message: 'Wrong' }

// Errors as react-hook-form has them, a list's rows by their place
const errorsOf = (errors: object) => errors as FieldErrors<RecipeFormInput>

const note = (part: RecipePart): RecipeWarning => ({ part, text: 'Check.' })

describe('components/recipe/recipe-form/utils', () => {
  describe('firstErrorField', () => {
    it.each<[string, object, ErrorField | undefined]>([
      [
        'the details before the lists',
        { ingredients: [{ name: wrong }], title: wrong },
        { part: 'details', name: 'title' },
      ],
      [
        'the details in the order they show',
        { tags: wrong, prepTime: wrong, description: wrong },
        { part: 'details', name: 'description' },
      ],
      [
        'a heading before the amount of the row it’s above',
        { ingredients: [undefined, { quantity: wrong, section: wrong }] },
        { part: 'ingredients', name: 'ingredients.1.section' },
      ],
      [
        'the first row with one, then its first field',
        {
          ingredients: [
            undefined,
            { name: wrong, quantity: wrong },
            { quantity: wrong },
          ],
        },
        { part: 'ingredients', name: 'ingredients.1.quantity' },
      ],
      [
        'the ingredients before the steps',
        {
          steps: [{ text: wrong }],
          ingredients: [undefined, undefined, { name: wrong }],
        },
        { part: 'ingredients', name: 'ingredients.2.name' },
      ],
      [
        'a step',
        { steps: [undefined, { text: wrong, section: wrong }] },
        { part: 'steps', name: 'steps.1.section' },
      ],
      [
        'a whole list, with no field',
        { ingredients: { root: { type: 'too_big', message: 'Too many' } } },
        { part: 'ingredients' },
      ],
      ['no field for none', {}, undefined],
    ])('finds %s', (_, errors, first) => {
      expect(firstErrorField(errorsOf(errors))).toEqual(first)
    })
  })

  it('puts an error on the list it’s in, or else on the details', () => {
    expect(
      partsWithErrors(
        errorsOf({ servings: wrong, tags: [wrong], steps: [{ text: wrong }] }),
      ),
    ).toEqual(new Set(['details', 'steps']))
  })

  describe('partsToCheck', () => {
    const noErrors = new Set<RecipePart>()
    const opened = (...parts: RecipePart[]) =>
      new Set<RecipePart>(['details', ...parts])

    it.each<
      [string, RecipeWarning[], Set<RecipePart>, Set<RecipePart>, RecipePart[]]
    >([
      ['a note not opened yet', [note('steps')], opened(), noErrors, ['steps']],
      ['none once it’s opened', [note('steps')], opened('steps'), noErrors, []],
      [
        'one with an error, opened or not',
        [],
        opened('ingredients'),
        new Set(['ingredients']),
        ['ingredients'],
      ],
      [
        'each in the order of the tabs',
        [note('steps'), note('ingredients')],
        opened(),
        new Set(['details']),
        ['details', 'ingredients', 'steps'],
      ],
    ])('marks %s', (_, warnings, seen, errorParts, parts) => {
      expect(partsToCheck(warnings, seen, errorParts)).toEqual(parts)
    })
  })

  it.each<[RecipePart[], string]>([
    [['steps'], 'Check the Steps tab.'],
    [['ingredients', 'steps'], 'Check the Ingredients and Steps tabs.'],
    [
      ['details', 'ingredients', 'steps'],
      'Check the Details, Ingredients, and Steps tabs.',
    ],
  ])('says to check %j', (parts, line) => {
    expect(checkLine(parts)).toBe(line)
  })
})
