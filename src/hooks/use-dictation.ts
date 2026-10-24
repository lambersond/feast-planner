import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

// The parts of the Web Speech API that dictation uses. TypeScript's DOM types
// leave out the recognition itself, since only some browsers have it.
type Alternative = { transcript: string }
type RecognitionResult = ArrayLike<Alternative> & { isFinal: boolean }

type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  addEventListener(
    type: 'result',
    listener: (event: { results: ArrayLike<RecognitionResult> }) => void,
  ): void
  addEventListener(
    type: 'error',
    listener: (event: { error: string }) => void,
  ): void
  addEventListener(type: 'end', listener: () => void): void
  start: () => void
  stop: () => void
  abort: () => void
}

type RecognitionConstructor = new () => Recognition

/**
 * What's been heard since dictation started: each part said before a pause,
 * and what's being said now, which can still change.
 */
export type Heard = { final: string[]; interim: string }

// What went wrong, for the person, by the browser's name for it. Safari says
// the service isn't allowed when Siri and Dictation are off, or it isn't
// allowed Speech Recognition, which the phone's settings change, not its own.
const ERRORS: Record<string, string> = {
  'not-allowed':
    'Feast Planner can’t use the microphone. Allow it in your browser’s settings, or use your keyboard’s microphone.',
  'service-not-allowed':
    'Your phone isn’t letting your browser turn speech into text. Turn on Dictation, or allow Speech Recognition for your browser, in your phone’s settings, or type instead.',
  'no-speech': 'Nothing was heard. Tap the microphone and try again.',
  'audio-capture': 'No microphone was found.',
  network: 'Dictation needs a connection. Try again, or type instead.',
}

const STOPPED = 'Dictation stopped. Try again, or type instead.'

// Chrome and Edge have it unprefixed or prefixed, Safari prefixed
function recognitionClass() {
  const speech = globalThis as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return speech.SpeechRecognition ?? speech.webkitSpeechRecognition
}

// Browsers don't gain or lose speech recognition while a page is open
const unsubscribe = () => {}
const subscribe = () => unsubscribe
const canRecognise = () => recognitionClass() !== undefined
// Pages render on the server, which can't know what the browser has
const onServer = () => false

// After each pause, the browser listens again this soon
const RESTART_DELAY = 250

type Part = { said: string; final: boolean }

// Whether `said` is `before` with more after it, or `before` again, as a
// browser can send what it's heard so far again in a new result
const LETTER = /[\p{L}\p{N}]/u
const goesOn = (said: string, before: string) =>
  said.toLocaleLowerCase().startsWith(before.toLocaleLowerCase()) &&
  !LETTER.test(said.charAt(before.length))

/**
 * The parts heard in one go at listening: one for each thing said before a
 * pause, the last of which can still change. The browser keeps every result
 * of the go, in a list that isn't an array, and may not be iterable in every
 * browser. One that goes on from the last part takes its place, as Chrome on
 * Android sends what it's heard so far again, and pieces of what's still
 * being said go together.
 */
function partsIn(results: ArrayLike<RecognitionResult>): Part[] {
  const parts: Part[] = []
  const each = Array.from(results, result => ({
    said: result[0]?.transcript.trim() ?? '',
    final: result.isFinal,
  }))
  for (const { said, final } of each) {
    if (!said) continue
    const last = parts.at(-1)
    const again = !!last && goesOn(said, last.said)
    if (last && (again || !last.final)) {
      last.said = again ? said : `${last.said} ${said}`
      last.final = final
    } else {
      parts.push({ said, final })
    }
  }
  return parts
}

/** Dictation that's listening, to end, keeping what was heard or not. */
type Dictation = { stop: VoidFunction; abort: VoidFunction }

type Listeners = {
  onHeard: (heard: Heard) => void
  onError: (message: string) => void
  /** Once it's stopped listening for good. */
  onEnd: VoidFunction
}

/**
 * Listens with the browser's speech recognition a thing at a time, starting
 * again after each pause, while the last go heard something. Phones' browsers
 * don't tell the pauses apart in one long go: Safari runs it all together,
 * and Chrome on Android ends it at the first pause. Undefined when the
 * browser won't start listening.
 */
function dictate(
  Recognise: RecognitionConstructor,
  { onHeard, onError, onEnd }: Listeners,
): Dictation | undefined {
  const lang = document.documentElement.lang || navigator.language || 'en-US'
  // What was heard before the last pause, a part for each thing said
  let heard: string[] = []
  let session: Recognition | undefined
  let restart: ReturnType<typeof setTimeout> | undefined
  // Whether it's been told to stop, so it doesn't listen again
  let stopping = false

  const finish = () => {
    clearTimeout(restart)
    restart = undefined
    onEnd()
  }

  // Listens until the next pause. False when the browser won't.
  const listen = () => {
    const current = new Recognise()
    current.lang = lang
    current.interimResults = true
    current.continuous = false
    current.maxAlternatives = 1

    let parts: Part[] = []
    let failed = false
    current.addEventListener('result', event => {
      parts = partsIn(event.results)
      const last = parts.at(-1)
      onHeard({
        final: [
          ...heard,
          ...parts.filter(part => part.final).map(part => part.said),
        ],
        interim: last && !last.final ? last.said : '',
      })
    })
    current.addEventListener('error', event => {
      failed = true
      // Aborted is dictation being stopped on purpose, as when the page is
      // hidden, and silence after saying things is the person being done
      if (event.error === 'aborted') return
      if (event.error === 'no-speech' && heard.length > 0) return
      onError(ERRORS[event.error] ?? STOPPED)
    })
    current.addEventListener('end', () => {
      // What was still being said is kept, as if there'd been a pause
      const said = parts.map(part => part.said)
      if (said.length > 0) {
        heard = [...heard, ...said]
        onHeard({ final: heard, interim: '' })
      }
      // Only after something was said, so silence ends it
      if (stopping || failed || said.length === 0) {
        finish()
        return
      }
      restart = setTimeout(() => {
        restart = undefined
        if (listen()) return
        onError(STOPPED)
        finish()
      }, RESTART_DELAY)
    })

    try {
      current.start()
    } catch {
      return false
    }
    session = current
    return true
  }

  // Between a pause and listening again, there's nothing to stop
  const end = (how: keyof Dictation) => {
    stopping = true
    if (restart === undefined) session?.[how]()
    else finish()
  }

  if (!listen()) return
  return { stop: () => end('stop'), abort: () => end('abort') }
}

/**
 * Dictation with the browser's own speech recognition, where it has it.
 * `start` listens until `stop`, calling back with what's been heard as it's
 * heard, each thing said before a pause a part of its own. It stops by
 * itself once nothing more is said, and when the page is hidden or closed.
 */
export function useDictation() {
  const supported = useSyncExternalStore(subscribe, canRecognise, onServer)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string>()
  const dictation = useRef<Dictation>(undefined)

  // The microphone isn't left on in a tab no one's looking at, or after
  // the page has gone
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') dictation.current?.abort()
    }

    document.addEventListener('visibilitychange', onHidden)
    return () => {
      document.removeEventListener('visibilitychange', onHidden)
      dictation.current?.abort()
    }
  }, [])

  const start = (onHeard: (heard: Heard) => void) => {
    const Recognise = recognitionClass()
    if (!Recognise || dictation.current) return

    setError(undefined)
    const started = dictate(Recognise, {
      onHeard,
      onError: setError,
      onEnd: () => {
        if (dictation.current === started) dictation.current = undefined
        setListening(false)
      },
    })
    if (!started) {
      setError(STOPPED)
      return
    }
    dictation.current = started
    setListening(true)
  }

  // Stops listening, keeping what was heard
  const stop = () => dictation.current?.stop()

  const clearError = () => setError(undefined)

  return { supported, listening, error, start, stop, clearError }
}
