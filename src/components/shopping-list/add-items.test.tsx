import { createRef } from 'react'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AddItems } from './add-items'
import type {
  ShoppingList,
  ShoppingListItem,
} from '@/schemas/shopping-list-schema'

const TODAY = '2026-10-24'

const added = (
  id: number,
  name: string,
  checked = false,
): ShoppingListItem => ({
  id,
  name,
  amount: '',
  recipes: [],
  checked,
  custom: true,
  uses: { meals: [], dishes: [] },
})

const listOf = (...items: ShoppingListItem[]): ShoppingList => ({
  firstDay: TODAY,
  lastDay: TODAY,
  meals: 0,
  items,
})

// What a browser's speech recognition says
const event = (type: string, details: object = {}) =>
  Object.assign(new Event(type), details)

// A browser's speech recognition, which the test speaks into
class FakeRecognition extends EventTarget {
  static latest: FakeRecognition
  start = jest.fn()
  stop = jest.fn(() => this.dispatchEvent(event('end')))
  abort = jest.fn()

  constructor() {
    super()
    FakeRecognition.latest = this
  }

  // Every result so far, as [what was said, whether it's final]
  hear(...parts: [string, boolean][]) {
    const results = parts.map(([transcript, isFinal]) =>
      Object.assign([{ transcript }], { isFinal }),
    )
    act(() => {
      this.dispatchEvent(event('result', { results }))
    })
  }

  // As a browser ends listening at a pause, hearing a thing at a time
  pause() {
    act(() => {
      this.dispatchEvent(event('end'))
    })
  }

  fail(error: string) {
    act(() => {
      this.dispatchEvent(event('error', { error }))
      this.dispatchEvent(event('end'))
    })
  }
}

const speech = globalThis as { SpeechRecognition?: unknown }
const recognition = () => FakeRecognition.latest

// What the API answers to an add
let answer: () => Promise<unknown>
const reply = (status: number, body: unknown) => () =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })

// An add that waits for the test to finish it, with what the API answers
function holdAdd(done: () => Promise<unknown>) {
  let finish: VoidFunction | undefined
  answer = () =>
    new Promise(resolve => {
      finish = () => resolve(done())
    })
  return () => act(async () => finish?.())
}

let onAdded: jest.Mock

function renderForm(list?: ShoppingList) {
  onAdded = jest.fn()
  render(
    <AddItems
      today={TODAY}
      list={list}
      onAdded={onAdded}
      fieldRef={createRef()}
    />,
  )
  return {
    field: screen.getByRole('textbox', { name: 'Add to the list' }),
    addButton: screen.getByRole('button', { name: 'Add' }),
  }
}

const sent = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url, init]) => [url, JSON.parse(String(init?.body))])

const status = () => screen.getByRole('status')
const microphone = () => screen.getByRole('button', { name: 'Dictate' })

beforeEach(() => {
  answer = reply(201, { list: listOf(added(1, 'Milk')) })
  globalThis.fetch = jest.fn(() => answer()) as never
})

afterEach(() => {
  jest.useRealTimers()
  delete speech.SpeechRecognition
})

describe('components/shopping-list/add-items', () => {
  it('adds one thing, keeping the field ready for the next', async () => {
    const user = userEvent.setup()
    const { field, addButton } = renderForm()
    expect(field).toHaveAttribute('enterkeyhint', 'done')
    expect(field).toHaveAttribute('autocomplete', 'off')
    expect(field).toHaveAttribute('autocapitalize', 'sentences')
    expect(addButton).toBeDisabled()

    await user.type(field, 'milk')
    await user.click(addButton)

    expect(sent()).toEqual([
      ['/api/shopping-list/items', { from: TODAY, names: ['milk'] }],
    ])
    expect(await screen.findByText('Added Milk.')).toBeInTheDocument()
    expect(onAdded).toHaveBeenCalledWith(listOf(added(1, 'Milk')))
    expect(field).toHaveValue('')
    expect(field).toHaveFocus()
  })

  it('adds several at once with Enter, the way they’re said', async () => {
    const user = userEvent.setup()
    answer = reply(201, {
      list: listOf(added(1, 'Milk'), added(2, 'Eggs'), added(3, 'Bread')),
    })
    const { field } = renderForm()

    await user.type(field, 'Milk, eggs, and bread.{Enter}')

    expect(sent()[0][1].names).toEqual(['Milk', 'eggs', 'bread'])
    expect(status()).toHaveTextContent('Added Milk, Eggs and Bread.')
  })

  it('counts what it added past a few', async () => {
    const user = userEvent.setup()
    answer = reply(201, {
      list: listOf(...['A', 'B', 'C', 'D'].map((name, at) => added(at, name))),
    })
    const { field } = renderForm()

    await user.type(field, 'a, b, c, d{Enter}')

    expect(await screen.findByText('Added 4 things.')).toBeInTheDocument()
  })

  it('says when it’s already on the list', async () => {
    const user = userEvent.setup()
    const list = listOf(added(1, 'Milk'))
    answer = reply(201, { list })
    const { field } = renderForm(list)

    await user.type(field, 'milk{Enter}')

    expect(
      await screen.findByText('Milk is already on the list.'),
    ).toBeInTheDocument()
  })

  it('says it’s added what was checked off but is needed again', async () => {
    const user = userEvent.setup()
    answer = reply(201, { list: listOf(added(1, 'Milk'), added(2, 'Eggs')) })
    const { field } = renderForm(
      listOf(added(1, 'Milk', true), added(2, 'Eggs')),
    )

    await user.type(field, 'milk, eggs{Enter}')

    expect(await screen.findByText('Added Milk.')).toBeInTheDocument()
  })

  it('can’t add only commas and spaces', async () => {
    const user = userEvent.setup()
    const { field, addButton } = renderForm()

    await user.type(field, ' , ;{Enter}')

    expect(addButton).toBeDisabled()
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it('shows it’s adding, keeping the field open for what’s next', async () => {
    const user = userEvent.setup()
    const finish = holdAdd(reply(201, { list: listOf(added(1, 'Milk')) }))
    const { field, addButton } = renderForm()

    await user.type(field, 'milk{Enter}')

    expect(addButton).toBeDisabled()
    expect(addButton).toHaveAttribute('aria-busy', 'true')
    // A phone hides its keyboard from a field that's read-only, and doesn't
    // bring it back after
    expect(field).not.toHaveAttribute('readonly')
    expect(field).toHaveValue('milk')
    expect(field).toHaveFocus()

    // What's written meanwhile is the next thing, once this one's added
    await user.type(field, 'eggs{Enter}')
    await finish()

    expect(addButton).not.toHaveAttribute('aria-busy')
    expect(sent().map(([, body]) => body.names)).toEqual([['milk']])
    expect(field).toHaveValue('eggs')
    expect(field).toHaveFocus()
    expect(status()).toHaveTextContent('Added Milk.')
  })

  it('keeps what’s written while adding apart from what couldn’t be added', async () => {
    const user = userEvent.setup()
    const finish = holdAdd(reply(500, {}))
    const { field } = renderForm()

    await user.type(field, 'milk{Enter}')
    await user.type(field, 'eggs')
    await finish()

    expect(screen.getByRole('alert')).toHaveTextContent(
      'That couldn’t be added. Try again.',
    )
    expect(field).toHaveValue('milk, eggs')
  })

  it('says it added only what was sent, not what another device added', async () => {
    const user = userEvent.setup()
    // Eggs were added on another phone since this list was shown
    answer = reply(201, { list: listOf(added(1, 'Eggs'), added(2, 'Milk')) })
    const { field } = renderForm(listOf())

    await user.type(field, 'milk{Enter}')

    expect(await screen.findByText('Added Milk.')).toBeInTheDocument()
    // Long names, as of links, wrap rather than run off the page
    expect(status()).toHaveClass('wrap-anywhere')
  })

  it('keeps the text, and says why, when it can’t be added', async () => {
    const user = userEvent.setup()
    answer = reply(422, {
      error: 'TOO_MANY_ITEMS',
      message: 'Your list can keep up to 100 things you’ve added.',
    })
    const { field } = renderForm()

    await user.type(field, 'milk{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your list can keep up to 100 things you’ve added.',
    )
    expect(field).toHaveValue('milk')
    expect(onAdded).not.toHaveBeenCalled()
  })

  it('says to try again when it can’t reach Feast Planner', async () => {
    const user = userEvent.setup()
    answer = () => Promise.reject(new TypeError('Failed to fetch'))
    const { field } = renderForm()

    await user.type(field, 'milk{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That couldn’t be added. Try again.',
    )
    expect(field).toHaveValue('milk')
  })

  it('adds as many as it can at once, leaving the rest to add next', async () => {
    const names = Array.from({ length: 22 }, (_, at) => `Thing ${at + 1}`)
    answer = reply(201, {
      list: listOf(...names.slice(0, 20).map((name, at) => added(at, name))),
    })
    const user = userEvent.setup()
    const { field } = renderForm()

    await user.click(field)
    await user.paste(names.join(', '))
    await user.keyboard('{Enter}')

    expect(sent()[0][1].names).toEqual(names.slice(0, 20))
    expect(await screen.findByText(/^Added 20 things./)).toHaveTextContent(
      'You can add up to 20 at once, so the rest are left to add.',
    )
    expect(field).toHaveValue('Thing 21, Thing 22')
  })

  describe('dictation', () => {
    beforeEach(() => {
      speech.SpeechRecognition = FakeRecognition
    })

    it('has no microphone where the browser can’t recognise speech', () => {
      delete speech.SpeechRecognition

      renderForm()

      expect(
        screen.queryByRole('button', { name: 'Dictate' }),
      ).not.toBeInTheDocument()
    })

    it('writes what’s heard into the field, after what’s there', async () => {
      const user = userEvent.setup()
      const { field } = renderForm()
      await user.type(field, 'Paper towels, ')

      await user.click(microphone())

      expect(microphone()).toHaveAttribute('aria-pressed', 'true')
      expect(status()).toHaveTextContent('Listening… pause between things')
      // Focus stays on the microphone, so a phone's keyboard stays closed
      expect(microphone()).toHaveFocus()

      recognition().hear(['bananas', false])
      expect(field).toHaveValue('Paper towels, bananas')

      // Each pause starts another thing after a comma
      recognition().hear(['Bananas.', true], [' oat milk', false])
      expect(field).toHaveValue('Paper towels, Bananas, oat milk')

      await user.click(microphone())

      expect(recognition().stop).toHaveBeenCalled()
      expect(microphone()).toHaveAttribute('aria-pressed', 'false')
      expect(field).toHaveValue('Paper towels, Bananas, oat milk')
      expect(status()).toHaveTextContent('')
    })

    it('writes each thing said after a pause after a comma, as phones hear them', async () => {
      jest.useFakeTimers()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      const { field } = renderForm()
      await user.click(microphone())
      const first = recognition()
      first.hear(['milk', true])

      // Phones' browsers stop listening at a pause, so it listens again
      first.pause()
      act(() => {
        jest.advanceTimersByTime(1000)
      })
      expect(recognition()).not.toBe(first)
      recognition().hear(['eggs', false])

      expect(field).toHaveValue('milk, eggs')
      expect(microphone()).toHaveAttribute('aria-pressed', 'true')
    })

    it('adds what was said, then goes back to the microphone', async () => {
      const user = userEvent.setup()
      answer = reply(201, { list: listOf(added(1, 'Milk'), added(2, 'Eggs')) })
      const { field, addButton } = renderForm()
      await user.click(microphone())
      recognition().hear(['milk', true], ['eggs', false])

      await user.click(addButton)

      expect(recognition().stop).toHaveBeenCalled()
      expect(sent()[0][1].names).toEqual(['milk', 'eggs'])
      expect(
        await screen.findByText('Added Milk and Eggs.'),
      ).toBeInTheDocument()
      expect(field).toHaveValue('')
      expect(microphone()).toHaveFocus()
    })

    it('stops writing into the field once it’s typed in', async () => {
      const user = userEvent.setup()
      const { field } = renderForm()
      await user.click(microphone())
      recognition().hear(['milk', false])

      await user.type(field, 's')

      expect(recognition().stop).toHaveBeenCalled()
      recognition().hear(['milk', true], ['eggs', true])
      expect(field).toHaveValue('milks')
    })

    it('says what went wrong', async () => {
      const user = userEvent.setup()
      const { field } = renderForm()
      await user.click(microphone())

      recognition().fail('not-allowed')

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Feast Planner can’t use the microphone.',
      )
      expect(microphone()).toHaveAttribute('aria-pressed', 'false')

      // Until there's something new to say
      await user.type(field, 'm')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
  })
})
