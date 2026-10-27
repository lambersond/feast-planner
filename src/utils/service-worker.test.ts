import { waitFor } from '@testing-library/react'
import { startServiceWorker } from './service-worker'

const register = jest.fn()

// A page that's still loading, or has loaded, as the browser says
let readyState: DocumentReadyState
const pageIs = (state: DocumentReadyState) => {
  readyState = state
}

const finishLoading = () => {
  pageIs('complete')
  globalThis.dispatchEvent(new Event('load'))
}

// How the app was built
const builtFor = (env: 'development' | 'production' | 'test') =>
  jest.replaceProperty(process.env, 'NODE_ENV', env)

beforeEach(() => {
  register.mockResolvedValue({})
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register },
  })
  jest.spyOn(document, 'readyState', 'get').mockImplementation(() => readyState)
  pageIs('loading')
  builtFor('production')
})

afterEach(() => {
  jest.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('utils/service-worker', () => {
  it('starts the worker for the whole site once the page has loaded', () => {
    startServiceWorker()
    expect(register).not.toHaveBeenCalled()

    finishLoading()

    expect(register).toHaveBeenCalledTimes(1)
    expect(register).toHaveBeenCalledWith('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    })
  })

  it('starts it straight away on a page that’s already loaded', () => {
    pageIs('complete')

    startServiceWorker()

    expect(register).toHaveBeenCalledTimes(1)
  })

  it('starts it once, however often the page says it’s loaded', () => {
    startServiceWorker()

    finishLoading()
    finishLoading()

    expect(register).toHaveBeenCalledTimes(1)
  })

  it.each(['development', 'test'] as const)(
    'doesn’t start it in a %s build, where it would get in the way of reloading',
    env => {
      builtFor(env)

      startServiceWorker()
      finishLoading()

      expect(register).not.toHaveBeenCalled()
    },
  )

  it('does nothing in a browser without service workers', async () => {
    Reflect.deleteProperty(navigator, 'serviceWorker')
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => {
      startServiceWorker()
      finishLoading()
    }).not.toThrow()

    // Not even a failure to log, as it isn't tried
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(logged).not.toHaveBeenCalled()
  })

  it('only logs it when the worker can’t start', async () => {
    const failed = new DOMException('Not allowed', 'SecurityError')
    register.mockRejectedValue(failed)
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {})
    pageIs('complete')

    startServiceWorker()

    await waitFor(() =>
      expect(logged).toHaveBeenCalledWith(
        'Feast Planner’s service worker didn’t start',
        failed,
      ),
    )
  })

  it('only logs it when the browser won’t let the page have one', async () => {
    // As in a sandboxed frame, where browsers have the property but throw
    // when it's read
    const sandboxed = new DOMException('Sandboxed', 'SecurityError')
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      get: () => {
        throw sandboxed
      },
    })
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {})
    pageIs('complete')

    expect(() => startServiceWorker()).not.toThrow()

    await waitFor(() =>
      expect(logged).toHaveBeenCalledWith(
        'Feast Planner’s service worker didn’t start',
        sandboxed,
      ),
    )
  })
})
