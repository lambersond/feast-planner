import { createRef } from 'react'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AddItems } from './add-items'
import { clearOutbox } from '@/utils/shopping-list-outbox/outbox'
import { outboxStore } from '@/utils/shopping-list-outbox/storage'
import type { ShoppingList, ShoppingListItem } from '@/schemas/types'

// Signed in, as the list's page is only shown to someone who is
jest.mock('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { id: 7 } } }),
}))

const TODAY = '2026-10-24'

const added = (
  id: number,
  name: string,
  checked = false,
): ShoppingListItem => ({
  id,
  key: name.toLowerCase(),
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

// The form, adding to the household's list as shown, or out of a household
// to the person's own, with their own list as shown when they're in one
function renderForm(
  list?: ShoppingList,
  {
    inHousehold = true,
    mine,
  }: { inHousehold?: boolean; mine?: ShoppingList } = {},
) {
  onAdded = jest.fn()
  const shown = (shownList?: ShoppingList) => ({
    list: shownList,
    planned: 0,
    changed: false,
  })
  const lists = inHousehold
    ? { household: shown(list), me: shown(mine) }
    : { me: shown(list) }
  const { unmount } = render(
    <AddItems
      inHousehold={inHousehold}
      today={TODAY}
      lists={lists}
      onAdded={onAdded}
      fieldRef={createRef()}
    />,
  )
  return {
    unmount,
    field: screen.getByRole('textbox', { name: 'Add to the list' }),
    // "Add" while there's one thing or none, "Add all 2" and so on for more
    addButton: screen.getByRole('button', { name: 'Add' }),
  }
}

const sent = () =>
  jest
    .mocked(globalThis.fetch)
    .mock.calls.map(([url, init]) => [url, JSON.parse(String(init?.body))])

const status = () => screen.getByRole('status')
const field = () => screen.getByRole('textbox', { name: 'Add to the list' })
const justForMe = () => screen.queryByRole('switch', { name: 'Just for me' })
const microphone = () => screen.getByRole('button', { name: 'Dictate' })

// What's written, as the things it'll add
const preview = () => screen.queryByRole('list', { name: 'To add' })
const toAdd = () =>
  within(screen.getByRole('list', { name: 'To add' }))
    .getAllByRole('button')
    .map(chip => chip.textContent)
const chip = (name: string) =>
  screen.getByRole('button', { name: `Don’t add ${name}` })

beforeEach(async () => {
  localStorage.clear()
  await clearOutbox()
  answer = reply(201, { list: listOf(added(1, 'Milk')) })
  globalThis.fetch = jest.fn(() => answer()) as never
})

afterEach(() => {
  jest.useRealTimers()
  delete speech.SpeechRecognition
})

describe('components/shopping-list/add-items', () => {
  it('adds to the person’s own list out of a household, with no choice of list', async () => {
    const { field, addButton } = renderForm(undefined, { inHousehold: false })
    expect(justForMe()).not.toBeInTheDocument()

    await userEvent.type(field, 'milk')
    await userEvent.click(addButton)

    expect(sent()).toEqual([
      [
        '/api/shopping-list/items',
        { from: TODAY, names: ['milk'], scope: 'me' },
      ],
    ])
    expect(await screen.findByText('Added Milk.')).toBeInTheDocument()
    expect(onAdded).toHaveBeenCalledWith('me', listOf(added(1, 'Milk')))
  })

  describe('in a household', () => {
    it('adds to the household’s list until the person chooses just for them', async () => {
      const { field } = renderForm()
      const toggle = screen.getByRole('switch', { name: 'Just for me' })
      expect(toggle).not.toBeChecked()
      // A target big enough to tap
      expect(toggle.closest('label')).toHaveClass('min-h-11')

      await userEvent.type(field, 'bread{Enter}')

      expect(sent()[0][1].scope).toBe('household')
      expect(onAdded).toHaveBeenCalledWith('household', expect.anything())
    })

    it('adds just for the person, saying so, as each list has it', async () => {
      // The household's list has milk, but their own doesn't yet
      const milk = listOf(added(31, 'Milk'))
      const { unmount } = renderForm(listOf(added(1, 'Milk')), {
        mine: listOf(),
      })
      answer = reply(201, { list: milk })

      await userEvent.click(screen.getByRole('switch', { name: 'Just for me' }))
      await userEvent.type(field(), 'milk{Enter}')

      expect(sent()[0][1].scope).toBe('me')
      expect(
        await screen.findByText('Added Milk, just for you.'),
      ).toBeInTheDocument()
      expect(onAdded).toHaveBeenCalledWith('me', milk)

      // Once their own list has it too
      unmount()
      renderForm(listOf(), { mine: milk })
      await userEvent.type(field(), 'milk{Enter}')
      expect(
        await screen.findByText('Milk is already on your own list.'),
      ).toBeInTheDocument()
    })

    it('keeps what’s added just for the person offline, saying so', async () => {
      answer = () => Promise.reject(new TypeError('Failed to fetch'))
      renderForm()

      await userEvent.click(screen.getByRole('switch', { name: 'Just for me' }))
      await userEvent.type(field(), 'milk{Enter}')

      expect(
        await screen.findByText(
          'Milk will be added, just for you, once you’re connected.',
        ),
      ).toBeVisible()
    })

    it('remembers just for the person in this browser', async () => {
      const { unmount } = renderForm()
      await userEvent.click(screen.getByRole('switch', { name: 'Just for me' }))
      unmount()

      renderForm()
      expect(screen.getByRole('switch', { name: 'Just for me' })).toBeChecked()
    })
  })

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
      [
        '/api/shopping-list/items',
        { from: TODAY, names: ['milk'], scope: 'household' },
      ],
    ])
    expect(await screen.findByText('Added Milk.')).toBeInTheDocument()
    expect(onAdded).toHaveBeenCalledWith('household', listOf(added(1, 'Milk')))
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

  it('keeps what’s added on the device to add once it can reach Feast Planner', async () => {
    const user = userEvent.setup()
    answer = () => Promise.reject(new TypeError('Failed to fetch'))
    const { field } = renderForm()

    await user.type(field, 'milk{Enter}')

    expect(
      await screen.findByText('Milk will be added once you’re connected.'),
    ).toBeVisible()
    expect(field).toHaveValue('')
    expect(await outboxStore().all()).toEqual([
      expect.objectContaining({ kind: 'add', scope: 'household', userId: 7 }),
    ])
    expect(onAdded).not.toHaveBeenCalled()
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

  describe('what’s to add', () => {
    it('shows what’s written as the things it’ll add, from two', async () => {
      const user = userEvent.setup()
      const { field, addButton } = renderForm()

      await user.type(field, 'milk')

      expect(preview()).not.toBeInTheDocument()
      expect(addButton).toHaveAccessibleName('Add')

      // Typed, it isn't rewritten, but shows how it splits
      await user.type(field, ' next eggs, and bread.')

      expect(field).toHaveValue('milk next eggs, and bread.')
      expect(screen.getByText('To add')).toBeVisible()
      expect(toAdd()).toEqual(['milk', 'eggs', 'bread'])
      // Said to be a list on an iPhone too, where one without markers is
      // otherwise just a group, without how many are in it
      expect(preview()).toHaveAttribute('role', 'list')
      expect(chip('eggs')).toHaveClass('min-h-11')
      // Long names, as of links, wrap rather than run off the page
      expect(within(chip('eggs')).getByText('eggs')).toHaveClass(
        'wrap-anywhere',
      )
      // Still the one button that adds
      expect(screen.getByRole('button', { name: 'Add all 3' })).toBe(addButton)
      expect(addButton).toHaveAttribute('type', 'submit')
    })

    it('adds all of them at once', async () => {
      const user = userEvent.setup()
      answer = reply(201, {
        list: listOf(added(1, 'Milk'), added(2, 'Eggs'), added(3, 'Bread')),
      })
      const { field } = renderForm()
      await user.type(field, 'Add milk add eggs, bread')

      await user.click(screen.getByRole('button', { name: 'Add all 3' }))

      expect(sent()[0][1].names).toEqual(['milk', 'eggs', 'bread'])
      expect(status()).toHaveTextContent('Added Milk, Eggs and Bread.')
      expect(preview()).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
    })

    it('takes one out, moving on to the next, then the one before, then to adding', async () => {
      const user = userEvent.setup()
      const { field, addButton } = renderForm()
      await user.type(field, 'milk, eggs, bread, tea')

      await user.click(chip('eggs'))

      expect(field).toHaveValue('milk, bread, tea')
      expect(toAdd()).toEqual(['milk', 'bread', 'tea'])
      expect(chip('bread')).toHaveFocus()
      expect(addButton).toHaveAccessibleName('Add all 3')

      await user.click(chip('tea'))

      expect(field).toHaveValue('milk, bread')
      expect(chip('bread')).toHaveFocus()

      await user.click(chip('milk'))

      expect(field).toHaveValue('bread')
      expect(preview()).not.toBeInTheDocument()
      // Not to the field, which would open a phone's keyboard
      expect(addButton).toHaveFocus()
      expect(addButton).toHaveAccessibleName('Add')
    })

    it('shows as many as one add takes, keeping the rest when one’s taken out', async () => {
      const names = Array.from({ length: 22 }, (_, at) => `Thing ${at + 1}`)
      const user = userEvent.setup()
      const { field, addButton } = renderForm()
      await user.click(field)
      await user.paste(names.join(', '))

      expect(toAdd()).toEqual(names.slice(0, 20))
      expect(addButton).toHaveAccessibleName('Add all 20')
      expect(
        screen.getByText('2 more are left for the next add.'),
      ).toBeInTheDocument()

      await user.click(chip('Thing 2'))

      const kept = names.filter(name => name !== 'Thing 2')
      expect(field).toHaveValue(kept.join(', '))
      expect(toAdd()).toEqual(kept.slice(0, 20))
      expect(chip('Thing 3')).toHaveFocus()
      expect(
        screen.getByText('1 more is left for the next add.'),
      ).toBeInTheDocument()
    })

    it('can’t take one out of what’s being added', async () => {
      const user = userEvent.setup()
      const finish = holdAdd(
        reply(201, { list: listOf(added(1, 'Milk'), added(2, 'Eggs')) }),
      )
      const { field } = renderForm()

      await user.type(field, 'milk, eggs{Enter}')

      expect(chip('eggs')).toBeDisabled()
      await finish()
      expect(field).toHaveValue('')
    })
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
      expect(status()).toHaveTextContent(
        'Listening… pause or say “next” between things',
      )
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

    it('writes the words said between things as commas, as they’re heard', async () => {
      const user = userEvent.setup()
      const { field, addButton } = renderForm()
      await user.type(field, 'Paper towels, ')
      await user.click(microphone())

      // Nothing yet, so what's written is as it was
      recognition().hear(['next', false])
      expect(field).toHaveValue('Paper towels, ')

      recognition().hear(['next bananas next', false])
      expect(field).toHaveValue('Paper towels, bananas')

      recognition().hear(['Next bananas.', true], ['add milk add eggs', false])
      expect(field).toHaveValue('Paper towels, bananas, milk, eggs')
      expect(toAdd()).toEqual(['Paper towels', 'bananas', 'milk', 'eggs'])

      recognition().hear(
        ['Next bananas.', true],
        ['Milk. Next item. Eggs.', true],
      )
      expect(field).toHaveValue('Paper towels, bananas, Milk, Eggs')
      expect(addButton).toHaveAccessibleName('Add all 4')
    })

    it('leaves what’s written as it was when only a word between things is said', async () => {
      jest.useFakeTimers()
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      answer = reply(201, {
        list: listOf(added(1, 'Paper towels'), added(2, 'Bananas')),
      })
      const { field, addButton } = renderForm()
      await user.type(field, 'Paper towels, ')
      await user.click(microphone())

      recognition().hear(['next', true])
      recognition().pause()
      expect(field).toHaveValue('Paper towels, ')

      // It listens again, and hears nothing more
      act(() => {
        jest.advanceTimersByTime(1000)
      })
      recognition().pause()
      expect(microphone()).toHaveAttribute('aria-pressed', 'false')

      // What's typed after is a thing of its own
      await user.type(field, 'bananas')

      expect(field).toHaveValue('Paper towels, bananas')
      expect(toAdd()).toEqual(['Paper towels', 'bananas'])
      expect(addButton).toHaveAccessibleName('Add all 2')

      // Nothing was said, so it's back to the field to keep typing
      await user.click(addButton)

      expect(
        await screen.findByText('Added Paper towels and Bananas.'),
      ).toBeInTheDocument()
      expect(field).toHaveFocus()
    })

    it('stops when one of what’s to add is taken out', async () => {
      const user = userEvent.setup()
      const { field, addButton } = renderForm()
      await user.click(microphone())
      recognition().hear(['milk next eggs', false])
      expect(field).toHaveValue('milk, eggs')

      await user.click(chip('eggs'))

      expect(recognition().stop).toHaveBeenCalled()
      expect(microphone()).toHaveAttribute('aria-pressed', 'false')
      expect(field).toHaveValue('milk')
      expect(addButton).toHaveFocus()
      recognition().hear(['milk next eggs', true], ['bread', true])
      expect(field).toHaveValue('milk')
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
