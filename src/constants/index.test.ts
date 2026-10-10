/** @jest-environment node */
import { existsSync } from 'node:fs'
import path from 'node:path'

afterEach(() => {
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL
  jest.resetModules()
})

describe('constants', () => {
  it('has the preview address until there’s another', async () => {
    const { SITE_URL } = await import('.')

    expect(SITE_URL).toBe('https://food-picker-preview.vercel.app')
  })

  it('has Vercel’s production domain on Vercel, such as an official one', async () => {
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'feastpicker.example.com'

    const { SITE_URL } = await import('.')

    expect(SITE_URL).toBe('https://feastpicker.example.com')
  })

  it('shares a logo that’s there', async () => {
    const { SHARE_LOGO } = await import('.')

    expect(existsSync(path.join('public', SHARE_LOGO.url))).toBe(true)
  })
})
