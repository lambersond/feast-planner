import { render, screen, within } from '@testing-library/react'
import { PRIVACY_CONTACT, PrivacyPolicy } from './privacy-policy'

const section = (name: string) => within(screen.getByRole('region', { name }))

describe('components/privacy', () => {
  it('says what Feast Planner keeps, with the date it changed', () => {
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
      'your-photos',
      'extension',
      'public-recipes',
      'voice',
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

  it('says where the photos people add are kept, and who can open them', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps').getByText(
        /the photos you add to them/,
      ),
    ).toBeInTheDocument()
    const photos = section('Photos you add to a recipe')
    expect(
      photos.getByText(/without the details phones store/),
    ).toBeInTheDocument()
    expect(
      photos.getByText(
        /straight away when you add it on the recipe’s own page/,
      ),
    ).toBeInTheDocument()
    expect(photos.getByText(/kept with Vercel Blob/)).toBeInTheDocument()
    expect(
      photos.getByText(/anyone who has the address can open it/),
    ).toBeInTheDocument()
    expect(
      photos.getByText(/the recipe isn’t saved, the photo is deleted/),
    ).toBeInTheDocument()
    expect(
      section('Public recipes').getByText(/Their photos are public too/),
    ).toBeInTheDocument()
    expect(
      section('Who else handles it').getByText(/keeps the photos you add/),
    ).toBeInTheDocument()
    expect(
      section('Keeping and deleting').getByText(
        /deleting the recipe, deletes the photo/,
      ),
    ).toBeInTheDocument()
  })

  it('says a photo read is kept only when it’s chosen as the recipe’s photo', () => {
    render(<PrivacyPolicy />)

    const reading = section('Reading recipes from photos')
    expect(
      reading.getByText(
        /doesn’t keep the photo, unless you choose it as the recipe’s photo/,
      ),
    ).toBeInTheDocument()
    expect(
      section('Photos you add to a recipe').getByText(
        /or choose one of the photos it was read from/,
      ),
    ).toBeInTheDocument()
  })

  it('says Feast Picker became Feast Planner, keeping and sharing nothing new', () => {
    render(<PrivacyPolicy />)

    const changes = section('Changes')
    expect(
      changes.getByText(/Feast Picker was renamed Feast Planner/),
    ).toBeInTheDocument()
    expect(
      changes.getByRole('link', { name: 'www.feastplanner.app' }),
    ).toHaveAttribute('href', 'https://www.feastplanner.app')
    expect(
      changes.getByText(/change nothing about what it keeps or shares/),
    ).toBeInTheDocument()
  })

  it('says the shopping list keeps what people add, until they remove it or shop', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps').getByText(
        /shopping list, with the things you add to it and what you’ve checked/,
      ),
    ).toBeInTheDocument()
    expect(
      section('Keeping and deleting').getByText(
        /kept until you remove them, or, once checked off, until your next shop/,
      ),
    ).toBeInTheDocument()
  })

  it('says dictation is the browser’s, which hears the voice, not Feast Planner', () => {
    render(<PrivacyPolicy />)

    const voice = section('Adding to your shopping list by voice')
    expect(
      voice.getByText(/uses your browser’s own speech recognition/),
    ).toBeInTheDocument()
    // By the speech service the browser uses, which on a phone is the
    // phone's, whoever made the browser
    const service = voice.getByText(/send what you say to a speech service/)
    expect(service).toHaveTextContent(
      /Google’s in Chrome and on Android phones/,
    )
    expect(service).toHaveTextContent(/Apple’s on iPhones and in Safari/)
    expect(service).toHaveTextContent(/Microsoft’s in Edge on a computer/)
    expect(
      voice.getByText(/stops when you tap it again, stop talking, or leave/),
    ).toBeInTheDocument()
    expect(
      voice.getByText(
        /Feast Planner gets only the text, as if you’d typed it, and never hears your voice/,
      ),
    ).toBeInTheDocument()
    expect(
      voice.getByText(/phone keyboard’s dictation works the same way/),
    ).toBeInTheDocument()
    expect(
      section('Who else handles it').getByText(
        /gets what you say when you use the microphone/,
      ),
    ).toHaveTextContent(/^Your browser’s speech service/)
  })

  it('says when it began to cover what people add to the list, and by voice', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Changes').getByText(
        /began to cover the things you add to your shopping list yourself/,
      ),
    ).toHaveTextContent(/^On \w+ \d+, \d{4}, .+, and adding them by voice.$/)
  })

  it('says who to write to, to delete an account or report a recipe', () => {
    render(<PrivacyPolicy />)

    const deleting = section('Keeping and deleting')
    const asks = [
      deleting.getByText(/To delete your account/),
      deleting.getByText(/To report a public recipe/),
      screen.getByRole('region', { name: 'Questions' }),
    ]
    for (const ask of asks) {
      expect(
        within(ask).getByRole('link', { name: PRIVACY_CONTACT }),
      ).toHaveAttribute('href', `mailto:${PRIVACY_CONTACT}`)
    }
  })
})
