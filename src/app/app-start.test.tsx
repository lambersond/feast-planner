import { render, screen } from '@testing-library/react'
import { AppStart } from './app-start'
import { Providers } from './providers'
import { watchConnection } from '@/utils/connectivity-store'
import { startServiceWorker } from '@/utils/service-worker'

jest.mock('next-auth/react', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: () => ({ status: 'unauthenticated' }),
}))
jest.mock('@/utils/service-worker', () => ({ startServiceWorker: jest.fn() }))
const stopWatching = jest.fn()
jest.mock('@/utils/connectivity-store', () => ({
  ...jest.requireActual('@/utils/connectivity-store'),
  watchConnection: jest.fn(() => stopWatching),
}))
jest.mock('@/components/install-app/install-state', () => ({
  listenForInstall: jest.fn(),
}))

describe('app/app-start', () => {
  it('listens for whether it can be installed as soon as the app’s code runs, before anything’s drawn', async () => {
    // Loaded afresh, as a browser first loads it
    await jest.isolateModulesAsync(async () => {
      await import('./app-start')
      const { listenForInstall } = jest.requireMock<{
        listenForInstall: jest.Mock
      }>('@/components/install-app/install-state')

      expect(listenForInstall).toHaveBeenCalledTimes(1)
    })
    expect(startServiceWorker).not.toHaveBeenCalled()
  })

  it('starts the service worker once it’s mounted, drawing nothing', () => {
    const { container } = render(<AppStart />)

    expect(startServiceWorker).toHaveBeenCalledTimes(1)
    expect(container).toBeEmptyDOMElement()
  })

  it('follows whether the app’s offline while it’s mounted', () => {
    const { unmount } = render(<AppStart />)
    expect(watchConnection).toHaveBeenCalledTimes(1)

    unmount()

    expect(stopWatching).toHaveBeenCalled()
  })

  it('is mounted with the providers, for every page, signed in or not', () => {
    render(
      <Providers>
        <p>A page</p>
      </Providers>,
    )

    expect(screen.getByText('A page')).toBeInTheDocument()
    expect(startServiceWorker).toHaveBeenCalledTimes(1)
  })
})
