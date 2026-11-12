import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import { IngredientsField } from './ingredients-field'
import { withSectionKeys } from './utils'
import { RECIPE_LIMITS } from '@/constants'
import type { RecipeFormInput } from '@/schemas/recipe-schema'

type Ingredients = RecipeFormInput['ingredients']

// The form's ingredients, each as its section and name
let form: UseFormReturn<RecipeFormInput>
const ingredients = () =>
  form
    .getValues('ingredients')
    .map(({ name, section }) => (section ? `${section}: ${name}` : name))

// Its sections keyed, as the recipe form has them
function Form({ value }: Readonly<{ value: Ingredients }>) {
  form = useForm<RecipeFormInput>({
    defaultValues: { ingredients: withSectionKeys(value) },
  })
  return (
    <FormProvider {...form}>
      <IngredientsField />
    </FormProvider>
  )
}

// One ingredient before any heading, then two for the sauce
const renderSauce = () =>
  render(
    <Form
      value={[
        { quantity: '1 tsp', name: 'salt' },
        { quantity: '3 tbsp', name: 'butter', section: 'Sauce' },
        { quantity: '1 cup', name: 'cream', section: 'Sauce' },
      ]}
    />,
  )

const button = (name: string) => screen.getByRole('button', { name })
const noButton = (name: string) =>
  expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
const status = () => screen.getByRole('status')
const headings = () =>
  screen
    .queryAllByRole('textbox', { name: /^Name of the section/ })
    .map(heading => (heading as HTMLInputElement).value)

const openMenu = (row: number) =>
  userEvent.click(button(`More for ingredient ${row}`))

async function choose(row: number, item: string) {
  await openMenu(row)
  await userEvent.click(button(item))
}

beforeAll(() => {
  // jsdom doesn't scroll
  Element.prototype.scrollIntoView = jest.fn()
})

describe('components/recipe/recipe-form/fields/ingredients-field', () => {
  it('has a menu on each row, before its remove button', () => {
    renderSauce()
    const more = button('More for ingredient 2')

    expect(more.nextElementSibling).toBe(button('Remove ingredient 2'))
    expect(more.querySelector('svg')).toHaveClass('lucide-ellipsis-vertical')
    // Its 44px buttons and their margin no taller than the 46px inputs, so
    // the row's no taller for them
    expect(more).toHaveClass('h-11')
    expect(more.parentElement).toHaveClass('mt-0.5')
  })

  it('adds an empty ingredient above or below, in its section, ready to type into', async () => {
    renderSauce()

    await choose(2, 'Add ingredient above')
    expect(ingredients()).toEqual([
      'salt',
      'Sauce: ',
      'Sauce: butter',
      'Sauce: cream',
    ])
    expect(screen.getByRole('textbox', { name: 'Amount 2' })).toHaveFocus()
    // Its heading now over the one added, the first in it
    expect(headings()).toEqual(['Sauce'])
    expect(
      screen.getByRole('textbox', {
        name: 'Name of the section before ingredient 2',
      }),
    ).toHaveValue('Sauce')

    await choose(1, 'Add ingredient below')
    expect(ingredients()).toEqual([
      'salt',
      '',
      'Sauce: ',
      'Sauce: butter',
      'Sauce: cream',
    ])
    expect(screen.getByRole('textbox', { name: 'Amount 2' })).toHaveFocus()
  })

  it('moves an ingredient past a heading before it moves it past another, and says so', async () => {
    renderSauce()

    await openMenu(1)
    noButton('Move up')
    await choose(2, 'Move up')
    expect(ingredients()).toEqual(['salt', 'butter', 'Sauce: cream'])
    expect(status()).toHaveTextContent('Ingredient 2 moved out of Sauce.')

    await choose(2, 'Move down')
    expect(ingredients()).toEqual(['salt', 'Sauce: butter', 'Sauce: cream'])
    expect(status()).toHaveTextContent('Ingredient 2 moved into Sauce.')

    await choose(2, 'Move down')
    expect(ingredients()).toEqual(['salt', 'Sauce: cream', 'Sauce: butter'])
    expect(button('More for ingredient 3')).toHaveFocus()
    expect(status()).toHaveTextContent('Ingredient 2 moved to ingredient 3.')
    expect(headings()).toEqual(['Sauce'])
  })

  it('starts a section at an ingredient, but not at one a heading’s over', async () => {
    renderSauce()

    await openMenu(2)
    noButton('Start a section here')

    await choose(3, 'Start a section here')
    const named = screen.getByRole('textbox', {
      name: 'Name of the section before ingredient 3',
    })
    expect(named).toHaveFocus()
    await userEvent.keyboard('To serve')

    expect(headings()).toEqual(['Sauce', 'To serve'])
    expect(ingredients()).toEqual(['salt', 'Sauce: butter', 'To serve: cream'])
  })

  it('adds a section at the end, with an empty ingredient, ready to name', async () => {
    renderSauce()

    await userEvent.click(button('Add section to ingredients'))

    expect(
      screen.getByRole('textbox', {
        name: 'Name of the section before ingredient 4',
      }),
    ).toHaveFocus()
    expect(headings()).toEqual(['Sauce', ''])
    expect(status()).toHaveTextContent('Section added.')
  })

  it('adds no section once there are as many ingredients as can be', () => {
    render(
      <Form
        value={Array.from({ length: RECIPE_LIMITS.ingredients }, (_, i) => ({
          quantity: '1 tsp',
          name: `spice ${i + 1}`,
        }))}
      />,
    )

    expect(button('Add several ingredients')).toBeInTheDocument()
    noButton('Add section to ingredients')
  })

  it('keeps the ingredients after a heading pasted among them in their own section', async () => {
    renderSauce()

    await userEvent.click(screen.getByRole('textbox', { name: 'Ingredient 2' }))
    await userEvent.paste('\nFor the dough:\n2 cups flour')
    expect(headings()).toEqual(['Sauce', 'For the dough', 'Sauce'])

    // Each its own section, renamed apart, and joined apart
    const last = screen.getByRole('textbox', {
      name: 'Name of the section before ingredient 4',
    })
    await userEvent.clear(last)
    await userEvent.type(last, 'To serve')
    await choose(3, 'Move up')
    expect(headings()).toEqual(['Sauce', 'To serve'])
    expect(ingredients()).toEqual([
      'salt',
      'Sauce: butter',
      'Sauce: flour',
      'To serve: cream',
    ])
  })
})
