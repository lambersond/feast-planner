import { render, screen, within } from '@testing-library/react'
import { PRIVACY_CONTACT, PrivacyPolicy } from './privacy-policy'

const section = (name: string) => within(screen.getByRole('region', { name }))

describe('components/privacy', () => {
  it('says what Feast Picker keeps, with the date it changed', () => {
    render(<PrivacyPolicy />)

    expect(
      screen.getByRole('heading', { name: 'Privacy policy', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByText(/^Updated \w+ \d+, \d{4}$/)).toBeInTheDocument()
    expect(
      screen.getAllByRole('heading', { level: 2 }).map(({ id }) => id),
    ).toEqual([
      'what-it-keeps',
      'other-sites',
      'photos',
      'extension',
      'public-recipes',
      'browser',
      'who-else',
      'deleting',
      'children',
      'changes',
      'contact',
    ])
  })

  it('says what the extension reads, and follows the store’s rules', () => {
    render(<PrivacyPolicy />)

    const extension = section('The extension and the bookmark')
    expect(
      extension.getByText(/They do nothing until you click them/),
    ).toBeInTheDocument()
    expect(
      extension.getByRole('link', {
        name: 'Chrome Web Store User Data Policy',
      }),
    ).toHaveAttribute('href', expect.stringMatching(/^https:\/\//))
    expect(extension.getByText(/Limited Use requirements/)).toBeInTheDocument()
    expect(
      section('Who else handles it').getByRole('link', {
        name: 'Google API Services User Data Policy',
      }),
    ).toBeInTheDocument()
  })

  it('says who to write to, to delete an account', () => {
    render(<PrivacyPolicy />)

    for (const name of ['Keeping and deleting', 'Questions']) {
      expect(
        section(name).getByRole('link', { name: PRIVACY_CONTACT }),
      ).toHaveAttribute('href', `mailto:${PRIVACY_CONTACT}`)
    }
  })
})
