import { render } from '@testing-library/react'
import { useSession } from 'next-auth/react'
import { Providers } from './providers'
import { useSavePlannedRecipes } from '@/hooks/use-save-planned-recipes'
import { useSendWaitingChanges } from '@/hooks/use-send-waiting-changes'
import { claimDevice } from '@/utils/device-data'

jest.mock('next-auth/react', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: jest.fn(),
}))
jest.mock('@/utils/service-worker', () => ({ startServiceWorker: jest.fn() }))
jest.mock('@/components/install-app/install-state', () => ({
  listenForInstall: jest.fn(),
}))
jest.mock('@/utils/device-data', () => ({ claimDevice: jest.fn() }))
jest.mock('@/hooks/use-save-planned-recipes', () => ({
  useSavePlannedRecipes: jest.fn(),
}))
jest.mock('@/hooks/use-send-waiting-changes', () => ({
  useSendWaitingChanges: jest.fn(),
}))
// What's loaded once signed in, tested with their hooks
jest.mock('@/hooks/use-recipes', () => ({
  ...jest.requireActual('@/hooks/use-recipes'),
  useLoadRecipes: jest.fn(),
}))
jest.mock('@/hooks/use-planned-meals', () => ({
  ...jest.requireActual('@/hooks/use-planned-meals'),
  useLoadPlannedMeals: jest.fn(),
}))

beforeEach(() => jest.mocked(claimDevice).mockResolvedValue())

const renderSignedIn = (session: object) => {
  jest.mocked(useSession).mockReturnValue(session as never)
  render(
    <Providers>
      <p>A page</p>
    </Providers>,
  )
}

describe('app/providers', () => {
  it('makes the device whoever signs in’s, saves their plan’s recipes for offline, and sends their changes made offline', () => {
    renderSignedIn({ status: 'authenticated', data: { user: { id: 7 } } })

    expect(claimDevice).toHaveBeenCalledWith(7)
    expect(useSavePlannedRecipes).toHaveBeenCalled()
    expect(useSendWaitingChanges).toHaveBeenCalledWith(7)
  })

  it('leaves the device as it is for someone signed out', () => {
    renderSignedIn({ status: 'unauthenticated' })

    expect(claimDevice).not.toHaveBeenCalled()
  })
})
