import { signOut } from 'next-auth/react'
import { signOutOfThisDevice } from './sign-out'
import { clearDeviceData } from '@/utils/device-data'
import { loadPage } from '@/utils/page-load'

jest.mock('next-auth/react', () => ({ signOut: jest.fn() }))
jest.mock('@/utils/device-data', () => ({ clearDeviceData: jest.fn() }))
jest.mock('@/utils/page-load', () => ({ loadPage: jest.fn() }))
jest.mock('@/utils/push-device', () => ({
  forgetThisDevice: jest.fn(async () => {}),
}))

beforeEach(() => jest.mocked(clearDeviceData).mockResolvedValue())

describe('components/responsive-app-bar/sections/sign-out', () => {
  it('deletes what the device kept of the person’s once they’re signed out, then goes home', async () => {
    jest.mocked(signOut).mockImplementation(async () => {
      expect(clearDeviceData).not.toHaveBeenCalled()
      return { url: 'https://www.feastplanner.app/' }
    })

    await signOutOfThisDevice()

    expect(signOut).toHaveBeenCalledWith({ redirect: false, callbackUrl: '/' })
    expect(clearDeviceData).toHaveBeenCalledTimes(1)
    expect(loadPage).toHaveBeenCalledWith('https://www.feastplanner.app/')
  })

  it('goes home signed out even when what the device kept can’t be deleted', async () => {
    jest.mocked(signOut).mockResolvedValue({ url: '/' })
    jest.mocked(clearDeviceData).mockRejectedValue(new Error('Blocked'))

    await signOutOfThisDevice()

    expect(loadPage).toHaveBeenCalledWith('/')
  })

  it('keeps everything, signed in, when signing out can’t reach the site', async () => {
    jest.mocked(signOut).mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(signOutOfThisDevice()).rejects.toThrow('Failed to fetch')

    expect(clearDeviceData).not.toHaveBeenCalled()
    expect(loadPage).not.toHaveBeenCalled()
  })
})
