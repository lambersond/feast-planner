import { act, renderHook } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { useDictation } from './use-dictation'

type Speech = {
  SpeechRecognition?: unknown
  webkitSpeechRecognition?: unknown
}

// What a browser's speech recognition says
const event = (type: string, details: object = {}) =>
  Object.assign(new Event(type), details)

// Whether the browser won't start listening, as when another tab is
let refuses = false
const startListening = () => {
  if (refuses) throw new Error('InvalidStateError')
}

// A browser's speech recognition, which the test speaks into
class FakeRecognition extends EventTarget {
  static latest: FakeRecognition
  static made = 0
  lang = ''
  interimResults = false
  continuous = false
  maxAlternatives = 0
  start = jest.fn(startListening)
  // Like a browser, stopping ends it without making what's being said final
  stop = jest.fn(() => this.dispatchEvent(event('end')))
  abort = jest.fn(() => {
    this.dispatchEvent(event('error', { error: 'aborted' }))
    this.dispatchEvent(event('end'))
  })

  constructor() {
    super()
    FakeRecognition.latest = this
    FakeRecognition.made += 1
  }

  // Every result so far, as [what was said, whether it's final], in a list
  // that's like an array but isn't one, as browsers have it
  hear(...parts: [string, boolean][]) {
    const results = parts.map(([transcript, isFinal]) =>
      Object.assign([{ transcript }], { isFinal }),
    )
    act(() => {
      this.dispatchEvent(
        event('result', {
          results: { ...results, length: results.length },
        }),
      )
    })
  }

  // As a browser ends listening at a pause, when it hears a thing at a time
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

// Long enough for the browser to listen again after a pause
const wait = () =>
  act(() => {
    jest.advanceTimersByTime(1000)
  })

// Shows whether it can dictate
function Microphone() {
  return useDictation().supported ? 'Dictate' : 'Type'
}

const speech = globalThis as Speech
const recognition = () => FakeRecognition.latest

function listen() {
  const onHeard = jest.fn()
  const hook = renderHook(() => useDictation())
  act(() => hook.result.current.start(onHeard))
  return { ...hook, onHeard }
}

beforeEach(() => {
  jest.useFakeTimers()
  FakeRecognition.made = 0
  speech.SpeechRecognition = FakeRecognition
})

afterEach(() => {
  jest.useRealTimers()
  refuses = false
  delete speech.SpeechRecognition
  delete speech.webkitSpeechRecognition
  document.documentElement.lang = ''
})

describe('components/shopping-list/use-dictation', () => {
  it('can’t dictate where the browser can’t recognise speech', () => {
    delete speech.SpeechRecognition
    const { result } = renderHook(() => useDictation())

    expect(result.current.supported).toBe(false)
    act(() => result.current.start(jest.fn()))
    expect(result.current.listening).toBe(false)
  })

  it('dictates with Safari’s prefixed recognition', () => {
    delete speech.SpeechRecognition
    speech.webkitSpeechRecognition = FakeRecognition

    const { result } = listen()

    expect(result.current.supported).toBe(true)
    expect(result.current.listening).toBe(true)
  })

  it('can’t dictate in the page the server renders', () => {
    expect(renderToString(<Microphone />)).toBe('Type')
  })

  it('listens in the page’s language, a thing at a time, passing on what’s heard as it’s heard', () => {
    document.documentElement.lang = 'en-GB'
    const { result, onHeard } = listen()

    // Phones' browsers don't tell pauses apart in one long go at listening
    expect(recognition()).toMatchObject({
      lang: 'en-GB',
      interimResults: true,
      continuous: false,
      maxAlternatives: 1,
    })
    expect(recognition().start).toHaveBeenCalled()
    expect(result.current.listening).toBe(true)

    recognition().hear(['milk', false])
    expect(onHeard).toHaveBeenLastCalledWith({ final: [], interim: 'milk' })

    recognition().hear(['milk', true])
    expect(onHeard).toHaveBeenLastCalledWith({ final: ['milk'], interim: '' })
  })

  it('listens again after each pause, until it’s stopped', () => {
    const { result, onHeard } = listen()
    const first = recognition()
    first.hear(['milk', true])

    first.pause()

    expect(onHeard).toHaveBeenLastCalledWith({ final: ['milk'], interim: '' })
    expect(result.current.listening).toBe(true)
    wait()
    expect(recognition()).not.toBe(first)
    expect(recognition()).toMatchObject({ continuous: false })
    expect(recognition().start).toHaveBeenCalled()

    // Each thing said is a part of its own, after what was said before
    recognition().hear(['eggs', false])
    expect(onHeard).toHaveBeenLastCalledWith({
      final: ['milk'],
      interim: 'eggs',
    })

    act(() => result.current.stop())

    expect(onHeard).toHaveBeenLastCalledWith({
      final: ['milk', 'eggs'],
      interim: '',
    })
    expect(result.current.listening).toBe(false)
    wait()
    expect(FakeRecognition.made).toBe(2)
  })

  it('keeps what was still being said when the browser ends at a pause', () => {
    const { onHeard } = listen()
    // As Safari can send it, never final
    recognition().hear(['milk', false])
    recognition().hear(['milk please', false])

    recognition().pause()
    wait()
    recognition().hear(['eggs', false])

    expect(onHeard).toHaveBeenLastCalledWith({
      final: ['milk please'],
      interim: 'eggs',
    })
  })

  it('splits what one go hears at its pauses, when the browser goes on past one', () => {
    const { onHeard } = listen()

    recognition().hear(['milk', true], [' eggs', false], [' and', false])

    expect(onHeard).toHaveBeenLastCalledWith({
      final: ['milk'],
      interim: 'eggs and',
    })
  })

  it.each([
    [
      'with more after it',
      [
        ['milk', true],
        ['milk eggs', true],
        ['milk eggs bread', false],
      ],
      { final: [], interim: 'milk eggs bread' },
    ],
    [
      'as it was',
      [
        ['Milk', true],
        ['milk', true],
        ['eggs', false],
      ],
      { final: ['milk'], interim: 'eggs' },
    ],
  ] as [string, [string, boolean][], object][])(
    'hears what Chrome on Android sends again %s once',
    (_, parts, heard) => {
      const { onHeard } = listen()

      recognition().hear(...parts)

      expect(onHeard).toHaveBeenLastCalledWith(heard)
    },
  )

  it('doesn’t take a word that starts like the last for it sent again', () => {
    const { onHeard } = listen()

    recognition().hear(['milk', true], ['milkshake', false])

    expect(onHeard).toHaveBeenLastCalledWith({
      final: ['milk'],
      interim: 'milkshake',
    })
  })

  it('stops by itself once nothing more is said, without saying anything went wrong', () => {
    const { result, onHeard } = listen()
    recognition().hear(['milk', true])
    recognition().pause()
    wait()

    recognition().fail('no-speech')

    expect(result.current.listening).toBe(false)
    expect(result.current.error).toBeUndefined()
    expect(onHeard).toHaveBeenLastCalledWith({ final: ['milk'], interim: '' })
    wait()
    expect(FakeRecognition.made).toBe(2)
  })

  it('stops when it hears nothing at all', () => {
    const { result } = listen()

    recognition().pause()
    wait()

    expect(result.current.listening).toBe(false)
    expect(FakeRecognition.made).toBe(1)
  })

  it('stops between one thing and the next when asked', () => {
    const { result, onHeard } = listen()
    recognition().hear(['milk', true])
    recognition().pause()

    act(() => result.current.stop())
    wait()

    expect(result.current.listening).toBe(false)
    expect(FakeRecognition.made).toBe(1)
    expect(onHeard).toHaveBeenLastCalledWith({ final: ['milk'], interim: '' })
  })

  it('says so when the browser won’t listen again after a pause', () => {
    const { result } = listen()
    recognition().hear(['milk', true])
    recognition().pause()
    refuses = true

    wait()

    expect(result.current.error).toBe(
      'Dictation stopped. Try again, or type instead.',
    )
    expect(result.current.listening).toBe(false)
  })

  it('listens in the browser’s language when the page doesn’t say', () => {
    listen()

    expect(recognition().lang).toBe(navigator.language)
  })

  it('stops when asked, keeping what was still being said', () => {
    const { result, onHeard } = listen()
    recognition().hear(['milk', true], ['eggs', false])

    act(() => result.current.stop())

    expect(recognition().stop).toHaveBeenCalled()
    expect(onHeard).toHaveBeenLastCalledWith({
      final: ['milk', 'eggs'],
      interim: '',
    })
    expect(result.current.listening).toBe(false)
  })

  it.each([
    ['not-allowed', /can’t use the microphone. Allow it in your browser’s/],
    // Safari, when Siri and Dictation are off, which its settings can't change
    [
      'service-not-allowed',
      /^Your phone isn’t letting your browser turn speech into text. Turn on/,
    ],
    ['no-speech', /^Nothing was heard. Tap the microphone and try again.$/],
    ['audio-capture', /^No microphone was found.$/],
    ['network', /^Dictation needs a connection. Try again, or type instead.$/],
    ['language-not-supported', /^Dictation stopped. Try again, or type/],
  ])('says what went wrong when it’s %s', (error, message) => {
    const { result } = listen()

    recognition().fail(error)

    expect(result.current.error).toMatch(message)
    expect(result.current.listening).toBe(false)
    wait()
    expect(FakeRecognition.made).toBe(1)
  })

  it('forgets what went wrong when it starts again, or is told to', () => {
    const { result } = listen()
    recognition().fail('no-speech')

    act(() => result.current.start(jest.fn()))
    expect(result.current.error).toBeUndefined()

    recognition().fail('no-speech')
    act(() => result.current.clearError())
    expect(result.current.error).toBeUndefined()
  })

  it('says so when the browser won’t start listening', () => {
    refuses = true

    const { result } = listen()

    expect(result.current.error).toBe(
      'Dictation stopped. Try again, or type instead.',
    )
    expect(result.current.listening).toBe(false)
  })

  it('stops, without saying anything went wrong, when the page is hidden', () => {
    const { result } = listen()
    const visibility = jest
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('hidden')

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(recognition().abort).toHaveBeenCalled()
    expect(result.current.listening).toBe(false)
    expect(result.current.error).toBeUndefined()
    visibility.mockRestore()
  })

  it('doesn’t listen again after a pause once the page is hidden', () => {
    const { result } = listen()
    recognition().hear(['milk', true])
    recognition().pause()
    const visibility = jest
      .spyOn(document, 'visibilityState', 'get')
      .mockReturnValue('hidden')

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    wait()

    expect(result.current.listening).toBe(false)
    expect(FakeRecognition.made).toBe(1)
    visibility.mockRestore()
  })

  it('stops when the page that’s listening goes', () => {
    const { unmount } = listen()

    unmount()

    expect(recognition().abort).toHaveBeenCalled()
  })

  it('doesn’t listen again after a pause once the page has gone', () => {
    const { unmount } = listen()
    recognition().hear(['milk', true])
    recognition().pause()

    unmount()
    wait()

    expect(FakeRecognition.made).toBe(1)
  })

  it('listens once at a time', () => {
    const { result } = listen()
    const first = recognition()

    act(() => result.current.start(jest.fn()))

    expect(recognition()).toBe(first)
  })
})
