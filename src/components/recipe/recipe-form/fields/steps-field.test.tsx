import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form'
import {
  dragRow,
  layOutRows,
  middleOf,
  ROW,
  stubPointerEvents,
} from './drag-test-utils'
import { StepsField } from './steps-field'
import { withSectionKeys } from './utils'
import { RECIPE_LIMITS } from '@/constants'
import type { RecipeFormInput } from '@/schemas/recipe-schema'

type Steps = RecipeFormInput['steps']

// The form's steps, each as its section and text
let form: UseFormReturn<RecipeFormInput>
const steps = () =>
  form
    .getValues('steps')
    .map(({ text, section }) => (section ? `${section}: ${text}` : text))

// Its sections keyed, as the recipe form has them
function Form({ value }: Readonly<{ value: Steps }>) {
  form = useForm<RecipeFormInput>({
    defaultValues: { steps: withSectionKeys(value) },
  })
  return (
    <FormProvider {...form}>
      <StepsField />
    </FormProvider>
  )
}

const renderSteps = (...value: Steps) => render(<Form value={value} />)

const ABC: Steps = [{ text: 'a' }, { text: 'b' }, { text: 'c' }]
// One step before any heading, then two for the sauce
const SAUCE: Steps = [
  { text: 'a' },
  { text: 'b', section: 'Sauce' },
  { text: 'c', section: 'Sauce' },
]

const button = (name: string) => screen.getByRole('button', { name })
const textbox = (name: string) => screen.getByRole('textbox', { name })
// The names of the list's section headings, in order
const headings = () =>
  screen
    .queryAllByRole('textbox', { name: /^Name of the section/ })
    .map(heading => (heading as HTMLInputElement).value)
const heading = (step: number) =>
  textbox(`Name of the section before step ${step}`)
const noButton = (name: string | RegExp) =>
  expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
const status = () => screen.getByRole('status')
const rowOf = (step: number) =>
  button(`Move step ${step}`).closest<HTMLElement>('[data-row]')
const dropLines = () => screen.queryAllByTestId('drop-line')

const openMenu = (step: number) =>
  userEvent.click(button(`More for step ${step}`))

async function choose(step: number, item: string) {
  await openMenu(step)
  await userEvent.click(button(item))
}

// Drags a step's handle to `y`, and lets go there
const drag = (step: number, y: number, pointerType?: string) =>
  dragRow(button(`Move step ${step}`), step, y, pointerType)

// The elements a step's moves scrolled into view
const scrolledTo = () =>
  jest.mocked(Element.prototype.scrollIntoView).mock.contexts

beforeAll(() => {
  stubPointerEvents()
  // jsdom doesn't scroll
  Element.prototype.scrollIntoView = jest.fn()
})

afterEach(() => jest.restoreAllMocks())

describe('components/recipe/recipe-form/fields/steps-field', () => {
  describe('each step’s menu', () => {
    it('offers to add a step above or below, and to move it, but not past either end', async () => {
      renderSteps(...ABC)

      await openMenu(1)
      expect(button('Add step above')).toBeInTheDocument()
      expect(button('Add step below')).toBeInTheDocument()
      expect(button('Move down')).toBeInTheDocument()
      noButton('Move up')

      await openMenu(3)
      expect(button('Move up')).toBeInTheDocument()
      noButton('Move down')
    })

    it('adds an empty step above or below, in its section, ready to type into', async () => {
      renderSteps(...SAUCE)

      await choose(2, 'Add step above')
      expect(steps()).toEqual(['a', 'Sauce: ', 'Sauce: b', 'Sauce: c'])
      expect(screen.getByRole('textbox', { name: 'Step 2' })).toHaveFocus()

      await choose(1, 'Add step below')
      expect(steps()).toEqual(['a', '', 'Sauce: ', 'Sauce: b', 'Sauce: c'])
      expect(screen.getByRole('textbox', { name: 'Step 2' })).toHaveFocus()
      // The menu's closed
      noButton('Add step above')
    })

    it('adds no more steps once there are as many as can be', async () => {
      renderSteps(
        ...Array.from({ length: RECIPE_LIMITS.steps }, (_, i) => ({
          text: `Step ${i + 1}`,
        })),
      )

      await openMenu(2)

      expect(button('Move up')).toBeInTheDocument()
      noButton(/^Add step (above|below)$/)
    })

    it('moves a step up or down, keeping focus on its menu, and says so', async () => {
      renderSteps(...ABC)

      await choose(3, 'Move up')
      expect(steps()).toEqual(['a', 'c', 'b'])
      expect(button('More for step 2')).toHaveFocus()
      expect(status()).toHaveTextContent('Step 3 moved to step 2.')

      await choose(1, 'Move down')
      expect(steps()).toEqual(['c', 'a', 'b'])
      expect(button('More for step 2')).toHaveFocus()
      expect(status()).toHaveTextContent('Step 1 moved to step 2.')
    })

    it('moves a step past a heading before it moves it past another step', async () => {
      renderSteps(...SAUCE)

      await choose(2, 'Move up')
      expect(steps()).toEqual(['a', 'b', 'Sauce: c'])
      expect(button('More for step 2')).toHaveFocus()
      expect(status()).toHaveTextContent('Step 2 moved out of Sauce.')

      await choose(2, 'Move down')
      expect(steps()).toEqual(['a', 'Sauce: b', 'Sauce: c'])
      expect(status()).toHaveTextContent('Step 2 moved into Sauce.')

      await choose(2, 'Move down')
      expect(steps()).toEqual(['a', 'Sauce: c', 'Sauce: b'])
    })
  })

  describe('dragging a step by its handle', () => {
    it.each(['mouse', 'touch'])(
      'moves it where it’s dropped with a %s, and says so',
      pointerType => {
        renderSteps(...ABC)
        const handle = button('Move step 1')
        const capture = jest.spyOn(handle, 'setPointerCapture')
        // A finger on it drags the step, rather than scroll the list
        expect(handle).toHaveClass('touch-none')

        // Past the middle of step 3
        drag(1, middleOf(3) + 10, pointerType)

        expect(steps()).toEqual(['b', 'c', 'a'])
        expect(status()).toHaveTextContent('Step 1 moved to step 3.')
        expect(handle).toHaveAccessibleName('Move step 3')
        expect(handle).toHaveFocus()
        // It kept the pointer as it went off it
        expect(capture).toHaveBeenCalledWith(1)
      },
    )

    it('has it follow the pointer, showing where it would land', () => {
      renderSteps(...ABC)
      const handle = button('Move step 3')

      layOutRows()
      fireEvent.pointerDown(handle, { clientY: middleOf(3) })
      fireEvent.pointerMove(handle, { clientY: middleOf(1) - 10 })
      expect(rowOf(3)).toHaveStyle({
        transform: `translateY(${-2 * ROW - 10}px)`,
      })
      // Drawn over the dragged step, which is lifted above the rest
      expect(within(rowOf(1)!).getByTestId('drop-line')).toHaveClass('z-20')
      expect(rowOf(3)).toHaveClass('z-10')

      // Back over where it started, where it would stay put
      fireEvent.pointerMove(handle, { clientY: middleOf(2) + 20 })
      expect(dropLines()).toHaveLength(0)

      // Between steps 1 and 2
      fireEvent.pointerMove(handle, { clientY: middleOf(1) + 10 })
      expect(dropLines()).toHaveLength(1)
      fireEvent.pointerUp(handle, { clientY: middleOf(1) + 10 })

      expect(steps()).toEqual(['a', 'c', 'b'])
      expect(rowOf(2)?.style.transform).toBe('')
      expect(dropLines()).toHaveLength(0)
    })

    it('puts it in the section of the step above where it lands, or of the one below when it lands first', () => {
      renderSteps(...SAUCE)

      drag(3, middleOf(1) - 10)
      expect(steps()).toEqual(['c', 'a', 'Sauce: b'])

      drag(1, middleOf(3) + 10)
      expect(steps()).toEqual(['a', 'Sauce: b', 'Sauce: c'])
    })

    it('takes a tap, or a press that hardly moves, for no drag', () => {
      renderSteps(...ABC)
      const handle = button('Move step 2')

      layOutRows()
      fireEvent.pointerDown(handle, { clientY: middleOf(2) })
      fireEvent.pointerMove(handle, { clientY: middleOf(2) + 3 })
      expect(rowOf(2)?.style.transform).toBe('')
      fireEvent.pointerUp(handle, { clientY: middleOf(2) + 3 })

      expect(steps()).toEqual(['a', 'b', 'c'])
      expect(status()).toBeEmptyDOMElement()
    })

    it('changes nothing dropped where it started', () => {
      renderSteps(...ABC)

      drag(2, middleOf(2) + 30)

      expect(steps()).toEqual(['a', 'b', 'c'])
      expect(status()).toBeEmptyDOMElement()
      expect(rowOf(2)?.style.transform).toBe('')
    })

    it('leaves it where it was on Escape, or when the browser takes the touch', async () => {
      renderSteps(...ABC)
      const handle = button('Move step 1')

      layOutRows()
      fireEvent.pointerDown(handle, { clientY: middleOf(1) })
      fireEvent.pointerMove(handle, { clientY: middleOf(3) + 10 })
      // Taken, so the modal the list's in stays open
      expect(fireEvent.keyDown(handle, { key: 'Escape' })).toBe(false)
      fireEvent.pointerUp(handle, { clientY: middleOf(3) + 10 })

      fireEvent.pointerDown(handle, { pointerType: 'touch', clientY: 150 })
      fireEvent.pointerMove(handle, { pointerType: 'touch', clientY: 400 })
      fireEvent.pointerCancel(handle, { pointerType: 'touch', clientY: 400 })
      fireEvent.pointerUp(handle, { pointerType: 'touch', clientY: 400 })

      expect(steps()).toEqual(['a', 'b', 'c'])
      expect(rowOf(1)?.style.transform).toBe('')
    })

    it('scrolls what the list is in while it’s held near the bottom', () => {
      let frame: FrameRequestCallback | undefined
      jest
        .spyOn(globalThis, 'requestAnimationFrame')
        .mockImplementation(next => {
          frame = next
          return 1
        })
      render(
        <div data-testid='scroller' style={{ overflowY: 'auto' }}>
          <Form value={ABC} />
        </div>,
      )
      const scroller = screen.getByTestId('scroller')
      jest
        .spyOn(scroller, 'getBoundingClientRect')
        .mockReturnValue({ top: 0, bottom: 4 * ROW } as DOMRect)
      const handle = button('Move step 1')
      const y = 4 * ROW - 10

      layOutRows()
      fireEvent.pointerDown(handle, { clientY: middleOf(1) })
      fireEvent.pointerMove(handle, { clientY: y })
      act(() => frame?.(0))
      act(() => frame?.(0))

      expect(scroller.scrollTop).toBeGreaterThan(0)
      // Still under the pointer as the list scrolls
      expect(rowOf(1)).toHaveStyle({
        transform: `translateY(${y - middleOf(1) + scroller.scrollTop}px)`,
      })
    })
  })

  it('moves a step with the arrow keys on its handle, as its menu does', async () => {
    renderSteps(...SAUCE)

    const handle = button('Move step 2')
    handle.focus()
    // Taken, so what the list's in doesn't scroll as well
    expect(fireEvent.keyDown(handle, { key: 'ArrowDown' })).toBe(false)
    expect(steps()).toEqual(['a', 'Sauce: c', 'Sauce: b'])
    expect(button('Move step 3')).toHaveFocus()
    expect(status()).toHaveTextContent('Step 2 moved to step 3.')

    // Nowhere to go past the end, then up past the heading
    await userEvent.keyboard('{ArrowDown}{ArrowUp}{ArrowUp}')
    expect(steps()).toEqual(['a', 'b', 'Sauce: c'])
    expect(button('Move step 2')).toHaveFocus()
    expect(status()).toHaveTextContent('Step 2 moved out of Sauce.')
  })

  it('keeps its controls beside its first line, its number and handle before it, its menu and remove button after it', () => {
    renderSteps(...ABC)
    const handle = button('Move step 2')
    const more = button('More for step 2')
    const remove = button('Remove step 2')

    expect(within(rowOf(2)!).getAllByRole('button')).toEqual([
      handle,
      more,
      remove,
    ])
    // Side by side, not one over the other
    expect(handle.parentElement).toHaveTextContent('2')
    expect(handle.parentElement).not.toHaveClass('flex-col')
    expect(more.parentElement).toBe(remove.parentElement)
    expect(more.parentElement).not.toHaveClass('flex-col')
    // Its three dots one over another
    expect(more.querySelector('svg')).toHaveClass('lucide-ellipsis-vertical')
    // As tall as a finger needs, and narrow
    expect(handle).toHaveClass('h-11', 'w-8')
    // Its focus ring inside it, clear of the number right beside it
    expect(handle).toHaveClass('focus-visible:-outline-offset-2')
    expect(more).toHaveClass('h-11', 'w-8')
    expect(remove).toHaveClass('min-h-11', 'min-w-8')
  })

  describe('sections', () => {
    it('offers to start a section at a step, but not at one a heading’s over', async () => {
      renderSteps(...SAUCE)

      await openMenu(1)
      expect(button('Start a section here')).toBeInTheDocument()

      await openMenu(2)
      noButton('Start a section here')
    })

    it('starts a section at a step, with the rest of its section, ready to name', async () => {
      renderSteps(...SAUCE)

      await choose(3, 'Start a section here')

      expect(headings()).toEqual(['Sauce', ''])
      expect(heading(3)).toHaveFocus()
      expect(heading(3)).toHaveAttribute(
        'placeholder',
        'Section name, like For the sauce',
      )
      expect(status()).toHaveTextContent('Section added.')

      await userEvent.keyboard('Gravy')
      expect(steps()).toEqual(['a', 'Sauce: b', 'Gravy: c'])
      // On to its first step, rather than send the form
      expect(fireEvent.keyDown(heading(3), { key: 'Enter' })).toBe(false)
      expect(textbox('Step 3')).toHaveFocus()
    })

    it('renames a section for all its steps, keeping its heading and focus while it’s emptied', async () => {
      renderSteps(...SAUCE, { text: 'd', section: 'Serve' })

      await userEvent.clear(heading(2))
      expect(headings()).toEqual(['', 'Serve'])
      expect(heading(2)).toHaveFocus()
      expect(steps()).toEqual(['a', 'b', 'c', 'Serve: d'])

      // Not joined to the next while it has the same name
      await userEvent.type(heading(2), 'Serve')
      expect(headings()).toEqual(['Serve', 'Serve'])
      expect(heading(2)).toHaveFocus()
      expect(steps()).toEqual(['a', 'Serve: b', 'Serve: c', 'Serve: d'])
    })

    it('removes a heading, its steps joining the section above, or none, and says so', async () => {
      renderSteps(...SAUCE, { text: 'd', section: 'Serve' })

      // Named by where it is too, as two headings can have one name
      await userEvent.click(button('Remove the heading Serve before step 4'))
      expect(headings()).toEqual(['Sauce'])
      expect(steps()).toEqual(['a', 'Sauce: b', 'Sauce: c', 'Sauce: d'])
      expect(textbox('Step 4')).toHaveFocus()
      expect(status()).toHaveTextContent(
        'Heading removed; its steps joined Sauce.',
      )

      await userEvent.click(button('Remove the heading Sauce before step 2'))
      expect(headings()).toEqual([])
      expect(steps()).toEqual(['a', 'b', 'c', 'd'])
      expect(textbox('Step 2')).toHaveFocus()
      expect(status()).toHaveTextContent(
        'Heading removed; its steps are in no section.',
      )
    })

    it('adds a section at the end, with an empty step, ready to name', async () => {
      renderSteps(...SAUCE)

      await userEvent.click(button('Add section to steps'))

      expect(headings()).toEqual(['Sauce', ''])
      expect(heading(4)).toHaveFocus()
      expect(textbox('Step 4')).toHaveValue('')
      expect(status()).toHaveTextContent('Section added.')

      await userEvent.keyboard('To serve')
      expect(steps()).toEqual(['a', 'Sauce: b', 'Sauce: c', 'To serve: '])
    })

    it('adds no section once there are as many steps as can be', () => {
      renderSteps(
        ...Array.from({ length: RECIPE_LIMITS.steps }, (_, i) => ({
          text: `Step ${i + 1}`,
        })),
      )

      expect(button('Add several steps')).toBeInTheDocument()
      noButton('Add section to steps')
    })

    it('takes away a heading once its steps are all removed', async () => {
      renderSteps(...SAUCE)

      await userEvent.click(button('Remove step 3'))
      expect(headings()).toEqual(['Sauce'])
      await userEvent.click(button('Remove step 2'))

      expect(headings()).toEqual([])
    })
  })

  it('keeps a step moved by its arrow keys or menu in view, as the list doesn’t follow it', async () => {
    renderSteps(...ABC)

    button('Move step 1').focus()
    await userEvent.keyboard('{ArrowDown}')
    expect(scrolledTo()).toHaveLength(1)
    expect(scrolledTo()[0]).toBe(rowOf(2))

    await choose(2, 'Move down')
    expect(scrolledTo()).toHaveLength(2)
    expect(scrolledTo()[1]).toBe(rowOf(3))
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
      block: 'nearest',
    })
  })
})
