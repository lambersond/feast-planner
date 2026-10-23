/** @jest-environment node */
import { existsSync } from 'node:fs'
import path from 'node:path'

afterEach(() => {
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL
  jest.resetModules()
})

describe('constants', () => {
  it('lives at www.feastplanner.app', async () => {
    const { SITE_URL } = await import('.')

    expect(SITE_URL).toBe('https://www.feastplanner.app')
  })

  it('keeps the www address when Vercel’s shortest domain is the bare one', async () => {
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'feastplanner.app'

    const { SITE_URL } = await import('.')

    expect(SITE_URL).toBe('https://www.feastplanner.app')
  })

  it('shares a logo that’s there', async () => {
    const { SHARE_LOGO } = await import('.')

    expect(existsSync(path.join('public', SHARE_LOGO.url))).toBe(true)
  })
})
