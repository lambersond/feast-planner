import { render, screen, within } from '@testing-library/react'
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

// Its sections keyed, as the recipe form has them, with the saved recipe's
// id when it's one
function Form({
  value,
  recipeId,
}: Readonly<{ value: Ingredients; recipeId?: number }>) {
  form = useForm<RecipeFormInput>({
    defaultValues: { ingredients: withSectionKeys(value) },
  })
  return (
    <FormProvider {...form}>
      <IngredientsField recipeId={recipeId} />
    </FormProvider>
  )
}

// One ingredient before any heading, then two for the sauce
const SAUCE: Ingredients = [
  { quantity: '1 tsp', name: 'salt' },
  { quantity: '3 tbsp', name: 'butter', section: 'Sauce' },
  { quantity: '1 cup', name: 'cream', section: 'Sauce' },
]
const renderSauce = () => render(<Form value={SAUCE} />)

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
  it('has a menu as each row’s last control, which ends with Remove, in red', async () => {
    renderSauce()
    const more = button('More for ingredient 3')
    const row = more.closest<HTMLElement>('[data-row]')!

    expect(within(row).getAllByRole('button')).toEqual([more])
    expect(row.lastElementChild).toBe(more.parentElement)
    expect(more.querySelector('svg')).toHaveClass('lucide-ellipsis-vertical')
    // Its 44px button and its margin no taller than the 46px inputs, so the
    // row's no taller for it
    expect(more).toHaveClass('h-11')
    expect(more.parentElement).toHaveClass('mt-0.5')

    await openMenu(3)
    const items = within(screen.getByRole('dialog')).getAllByRole('button')
    expect(items.map(item => item.textContent)).toEqual([
      'Add ingredient above',
      'Add ingredient below',
      'Start a section here',
      'Add a swap',
      'Move up',
      'Remove ingredient',
    ])
    expect(items.at(-1)).toHaveClass('text-danger')
  })

  it('offers swap ideas after Add a swap on a saved recipe, with sparkles, but not while they’re open', async () => {
    render(<Form value={SAUCE} recipeId={5} />)

    await openMenu(3)
    const items = within(screen.getByRole('dialog')).getAllByRole('button')
    expect(items.map(item => item.textContent)).toEqual([
      'Add ingredient above',
      'Add ingredient below',
      'Start a section here',
      'Add a swap',
      'Swap ideas',
      'Move up',
      'Remove ingredient',
    ])
    expect(button('Swap ideas').querySelector('svg')).toHaveClass(
      'lucide-sparkles',
    )

    await userEvent.click(button('Swap ideas'))
    expect(
      screen.getByRole('region', { name: 'Swap ideas for cream' }),
    ).toBeInTheDocument()
    await openMenu(3)
    noButton('Swap ideas')
  })

  it('offers no swap ideas past the 60 lines AI is sent', async () => {
    render(
      <Form
        value={Array.from({ length: 61 }, (_, i) => ({
          quantity: '1 tsp',
          name: `spice ${i + 1}`,
        }))}
        recipeId={5}
      />,
    )

    await openMenu(60)
    expect(button('Swap ideas')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await openMenu(61)
    noButton('Swap ideas')
  })

  // With the real popover, which gives focus back to its button as it
  // closes, though that button's gone with its row
  it.each([
    [
      'the next one’s menu',
      SAUCE,
      2,
      ['salt', 'Sauce: cream'],
      'Removed butter.',
      'More for ingredient 2',
    ],
    [
      'the menu of the one before, after the last',
      SAUCE,
      3,
      ['salt', 'Sauce: butter'],
      'Removed cream.',
      'More for ingredient 2',
    ],
    [
      'adding, once none are left',
      [{ quantity: '', name: '' }],
      1,
      [],
      'Ingredient 1 removed.',
      'Add ingredient',
    ],
  ])(
    'removes an ingredient from its menu, says so, and focuses %s',
    async (_, value, row, left, message, focused) => {
      render(<Form value={value} />)

      await choose(row, 'Remove ingredient')

      expect(ingredients()).toEqual(left)
      expect(status()).toHaveTextContent(message)
      expect(button(focused)).toHaveFocus()
    },
  )

  it('adds a swap under an ingredient from its menu, ready to type into, and focuses the ingredient once it’s removed', async () => {
    renderSauce()

    await choose(3, 'Add a swap')
    const swap = screen.getByRole('textbox', {
      name: 'Swap 1 for ingredient 3',
    })
    expect(swap).toHaveFocus()
    expect(swap).toHaveAttribute('maxLength', '80')
    await userEvent.keyboard('half-and-half')
    expect(form.getValues('ingredients.2.swaps')).toEqual(['half-and-half'])

    await userEvent.click(button('Remove swap 1 for ingredient 3'))

    expect(screen.getByRole('textbox', { name: 'Ingredient 3' })).toHaveFocus()
    expect(form.getValues('ingredients.2.swaps')).toEqual([])
  })

  it('offers no more swaps once an ingredient has 3, kept outside its row, and once one’s removed says so and focuses the next', async () => {
    render(
      <Form
        value={[
          { quantity: '1 lb', name: 'ground beef', swaps: ['a', 'b', 'c'] },
        ]}
      />,
    )

    const more = button('More for ingredient 1')
    const row = more.closest<HTMLElement>('[data-row]')!
    expect(within(row).getAllByRole('button')).toEqual([more])
    await openMenu(1)
    noButton('Add a swap')
    await userEvent.keyboard('{Escape}')

    await userEvent.click(button('Remove swap 2 for ingredient 1'))

    expect(form.getValues('ingredients.0.swaps')).toEqual(['a', 'c'])
    expect(status()).toHaveTextContent('Removed b.')
    expect(
      screen.getByRole('textbox', { name: 'Swap 2 for ingredient 1' }),
    ).toHaveFocus()
    await choose(1, 'Add a swap')
    expect(
      screen.getByRole('textbox', { name: 'Swap 3 for ingredient 1' }),
    ).toHaveFocus()
  })

  it('adds a list pasted into a row with only a swap after it, keeping the swap', async () => {
    render(<Form value={[{ quantity: '', name: '', swaps: ['ghee'] }]} />)

    await userEvent.click(screen.getByRole('textbox', { name: 'Ingredient 1' }))
    await userEvent.paste('1 cup flour\n2 eggs')

    expect(ingredients()).toEqual(['', 'flour', 'eggs'])
    expect(form.getValues('ingredients.0.swaps')).toEqual(['ghee'])
  })

  it('makes the buttons that add to the list tall enough to tap', () => {
    renderSauce()

    for (const name of [
      'Add ingredient',
      'Add several ingredients',
      'Add section to ingredients',
    ])
      expect(button(name)).toHaveClass('min-h-11')
  })

  it('focuses the box for adding several, if it’s open, once none are left', async () => {
    render(<Form value={[{ quantity: '', name: '' }]} />)
    await userEvent.click(button('Add several ingredients'))

    await choose(1, 'Remove ingredient')

    expect(
      screen.getByRole('textbox', { name: 'One ingredient per line' }),
    ).toHaveFocus()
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
