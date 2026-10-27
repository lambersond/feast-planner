import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import { InstallAppSection } from './install-app-section'
import { listenForInstall } from '@/components/install-app/install-state'

// Chrome on a Samsung Galaxy phone
const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

const HEADING = { name: 'Feast Planner app' }
const INSTALL = { name: 'Install app' }

const SAMSUNG =
  'Find it on your Apps screen. On a Samsung phone, to have it on your Home screen too, turn on Add new apps to Home screen in Home screen settings.'
const FROM_CHROMES_MENU =
  'To install it, open Chrome’s ⋮ menu and tap Install app (or Add to Home screen, then Install). If the menu says Open in app, it’s already installed.'
const FROM_A_COMPUTERS_BROWSER =
  'To install it in Chrome or Edge, use the install icon in the address bar, or the browser’s menu.'

type Outcome = 'accepted' | 'dismissed'

// What Chrome sends a page it would install, with the person's answer to
// its dialog
function offerInstall() {
  const answer = Promise.withResolvers<{ outcome: Outcome }>()
  const event = Object.assign(
    new Event('beforeinstallprompt', { cancelable: true }),
    {
      prompt: jest.fn(async () => {}),
      userChoice: answer.promise,
      answer: (outcome: Outcome) =>
        act(async () => answer.resolve({ outcome })),
    },
  )
  act(() => {
    globalThis.dispatchEvent(event)
  })
  return event
}

function onDevice(userAgent: string) {
  Object.defineProperty(navigator, 'userAgent', {
    configurable: true,
    value: userAgent,
  })
}

let stop: VoidFunction

beforeEach(() => {
  stop = listenForInstall()
})

afterEach(() => {
  act(() => stop())
  Reflect.deleteProperty(navigator, 'userAgent')
  Reflect.deleteProperty(navigator, 'standalone')
})

const section = () => screen.getByRole('region', HEADING)

// What the section says, under its heading
const said = () => section().textContent?.replace(HEADING.name, '').trim()

describe('app/account/install-app-section', () => {
  it('offers to install it with the browser’s own dialog, when it has one', async () => {
    render(<InstallAppSection />)
    const event = offerInstall()

    expect(
      within(section()).getByRole('heading', { ...HEADING, level: 2 }),
    ).toBeInTheDocument()
    const button = screen.getByRole('button', INSTALL)
    expect(button).toHaveAccessibleDescription(
      'Install Feast Planner on this device to open it from your Home screen, like any app.',
    )
    // The smallest comfortable tap
    expect(button).toHaveClass('h-11')

    await userEvent.click(button)

    expect(event.prompt).toHaveBeenCalledTimes(1)
  })

  it('says it’s installed once the person accepts, with where to find it on Android', async () => {
    onDevice(ANDROID)
    render(<InstallAppSection />)
    const event = offerInstall()
    await userEvent.click(screen.getByRole('button', INSTALL))

    await event.answer('accepted')

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent(`Feast Planner is installed.${SAMSUNG}`)
    expect(
      within(status).getByText('Add new apps to Home screen'),
    ).toBeVisible()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    // As the button's gone, and taken focus with it
    expect(status.parentElement).toHaveFocus()
  })

  it('says only that it’s installed on a computer', async () => {
    render(<InstallAppSection />)
    const event = offerInstall()
    await userEvent.click(screen.getByRole('button', INSTALL))

    await event.answer('accepted')

    expect(screen.getByRole('status')).toHaveTextContent(
      /^Feast Planner is installed\.$/,
    )
  })

  it('keeps the button, saying nothing more, when the person closes the dialog', async () => {
    render(<InstallAppSection />)
    const event = offerInstall()
    await userEvent.click(screen.getByRole('button', INSTALL))

    await event.answer('dismissed')

    expect(screen.getByRole('button', INSTALL)).toHaveFocus()
    expect(said()).toBe(
      'Install Feast Planner on this device to open it from your Home screen, like any app.Install app',
    )
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('leaves focus where the person moved it while the dialog was shown', async () => {
    render(
      <>
        <InstallAppSection />
        <input aria-label='Elsewhere' />
      </>,
    )
    const event = offerInstall()
    await userEvent.click(screen.getByRole('button', INSTALL))
    await userEvent.click(screen.getByRole('textbox', { name: 'Elsewhere' }))

    await event.answer('accepted')

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Elsewhere' })).toHaveFocus()
  })

  it('says so when it’s installed from the browser’s own offer, leaving focus be', () => {
    onDevice(ANDROID)
    render(<InstallAppSection />)
    offerInstall()

    act(() => {
      globalThis.dispatchEvent(new Event('appinstalled'))
    })

    expect(screen.getByRole('status')).toHaveTextContent(SAMSUNG)
    expect(document.body).toHaveFocus()
  })

  it('says only that it’s the app, when it’s open as the app', () => {
    Object.defineProperty(navigator, 'standalone', {
      configurable: true,
      value: true,
    })
    onDevice(IPHONE)

    render(<InstallAppSection />)

    expect(said()).toBe('You’re using the Feast Planner app.')
  })

  it('says how to add it from Safari on an iPhone, as for notifications', () => {
    onDevice(IPHONE)

    render(<InstallAppSection />)

    expect(
      screen.getByText(
        'On an iPhone or iPad, add Feast Planner to your Home Screen to open it like any app:',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getAllByRole('listitem').map(step => step.textContent),
    ).toEqual(['Tap Share  in Safari.', 'Tap Add to Home Screen.'])
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says how to install it from Chrome’s menu on Android, and where it goes on a Samsung', () => {
    onDevice(ANDROID)

    render(<InstallAppSection />)

    expect(said()).toBe(`${FROM_CHROMES_MENU}${SAMSUNG}`)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says how to install it from the browser on a computer, without the phone’s steps', () => {
    render(<InstallAppSection />)

    expect(said()).toBe(FROM_A_COMPUTERS_BROWSER)
  })

  it('says how to install it from the menu once there’s no dialog left to show', async () => {
    onDevice(ANDROID)
    render(<InstallAppSection />)
    const event = offerInstall()
    await userEvent.click(screen.getByRole('button', INSTALL))
    await event.answer('dismissed')

    // As when Chrome sends no other event
    await userEvent.click(screen.getByRole('button', INSTALL))

    expect(event.prompt).toHaveBeenCalledTimes(1)
    expect(said()).toBe(`${FROM_CHROMES_MENU}${SAMSUNG}`)
    expect(screen.getByText(/^To install it, open/).parentElement).toHaveFocus()
  })

  it('draws the computer’s steps on the server, as it can’t tell the device there', () => {
    onDevice(ANDROID)
    offerInstall()

    const html = renderToString(<InstallAppSection />)

    expect(html).toContain('Feast Planner app')
    expect(html).toContain('use the install icon in the address bar')
    expect(html).not.toContain('Install app')
  })
})
