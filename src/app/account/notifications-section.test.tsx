import { createRef } from 'react'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NotificationsSection } from './notifications-section'
import {
  type PushState,
  usePushSettings,
  vapidPublicKey,
} from '@/components/push'

jest.mock('@/components/push', () => ({
  ...jest.requireActual('@/components/push'),
  usePushSettings: jest.fn(),
  vapidPublicKey: jest.fn(),
}))

const REMIND = { name: 'Remind me of today’s meals' }
const HOUR = { name: 'Hour' }
const ZONE = { name: 'Time zone' }

const OFF_HERE =
  'Notifications aren’t on for this device, so the reminder won’t come here.'

const reply = (status: number, body?: unknown) =>
  ({ ok: status < 400, status, json: async () => body }) as Response

// The reminder the API has, and what each change sent it
let stored: unknown
const saves = () =>
  jest
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === 'PUT')
    .map(([, init]) => JSON.parse(String(init?.body)))

function pushIs(state: PushState) {
  jest.mocked(vapidPublicKey).mockReturnValue('BPublicVapidKey')
  jest.mocked(usePushSettings).mockReturnValue({
    state,
    busy: false,
    button: createRef(),
    text: createRef(),
    turnOn: jest.fn(),
    turnOff: jest.fn(),
  })
}

// This device's time zone, as the browser says it
function deviceIn(timeZone: string) {
  const options = new Intl.DateTimeFormat().resolvedOptions()
  jest
    .spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
    .mockReturnValue({ ...options, timeZone })
}

async function renderSection() {
  render(<NotificationsSection />)
  return screen.findByRole('switch', REMIND)
}

beforeEach(() => {
  stored = { on: false }
  globalThis.fetch = jest.fn(async (_url: string, init?: RequestInit) =>
    init?.method === 'PUT' ? reply(204) : reply(200, stored),
  ) as never
  jest.mocked(vapidPublicKey).mockReturnValue(undefined as never)
  deviceIn('America/Chicago')
})

afterEach(() => {
  jest.restoreAllMocks()
})

describe('app/account/notifications-section', () => {
  it('offers the reminder, off until it’s turned on, saying when it comes', async () => {
    const remind = await renderSection()

    expect(
      screen.getByRole('region', { name: 'Notifications' }),
    ).toBeInTheDocument()
    expect(remind).not.toBeChecked()
    expect(remind).toHaveAccessibleDescription(
      'Once a day, only on days with meals planned by then. Notifications need to be on for this device.',
    )
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('/api/account/reminder', {
      credentials: 'include',
    })
  })

  it('turns it on at 7 AM in this device’s time zone, saving it at once', async () => {
    await userEvent.click(await renderSection())

    expect(screen.getByRole('switch', REMIND)).toBeChecked()
    expect(screen.getByRole('combobox', HOUR)).toHaveDisplayValue('7 AM')
    expect(screen.getByRole('combobox', ZONE)).toHaveDisplayValue('Chicago')
    expect(await screen.findByRole('status')).toHaveTextContent('Saved')
    expect(saves()).toEqual([
      { on: true, hour: 7, timeZone: 'America/Chicago' },
    ])
  })

  it('shows the hour and time zone it was saved with, on any device', async () => {
    stored = { on: true, hour: 18, timeZone: 'Asia/Tokyo' }

    expect(await renderSection()).toBeChecked()

    expect(screen.getByRole('combobox', HOUR)).toHaveDisplayValue('6 PM')
    expect(screen.getByRole('combobox', ZONE)).toHaveDisplayValue('Tokyo')
  })

  it('saves a new hour and time zone as they’re chosen', async () => {
    stored = { on: true, hour: 7, timeZone: 'America/Chicago' }
    await renderSection()

    await userEvent.selectOptions(screen.getByRole('combobox', HOUR), '6 AM')
    await waitFor(() => expect(saves()).toHaveLength(1))
    await userEvent.selectOptions(
      screen.getByRole('combobox', ZONE),
      'Europe/London',
    )

    await waitFor(() =>
      expect(saves()).toEqual([
        { on: true, hour: 6, timeZone: 'America/Chicago' },
        { on: true, hour: 6, timeZone: 'Europe/London' },
      ]),
    )
    expect(screen.getByRole('status')).toHaveTextContent('Saved')
  })

  it('saves a change made while another saves after it, so the last one stays', async () => {
    const saving = Promise.withResolvers<Response>()
    jest
      .mocked(fetch)
      .mockImplementationOnce(async () => reply(200, stored))
      .mockImplementationOnce(() => saving.promise)
    await userEvent.click(await renderSection())

    await userEvent.selectOptions(screen.getByRole('combobox', HOUR), '9 AM')
    expect(saves()).toHaveLength(1)
    await act(async () => saving.resolve(reply(204)))

    await waitFor(() =>
      expect(saves()).toEqual([
        { on: true, hour: 7, timeZone: 'America/Chicago' },
        { on: true, hour: 9, timeZone: 'America/Chicago' },
      ]),
    )
  })

  it('turns it off, forgetting when it came', async () => {
    stored = { on: true, hour: 7, timeZone: 'America/Chicago' }

    await userEvent.click(await renderSection())

    expect(screen.getByRole('switch', REMIND)).not.toBeChecked()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    await waitFor(() => expect(saves()).toEqual([{ on: false }]))
  })

  it('goes back as it was, saying why, when it can’t be saved', async () => {
    jest
      .mocked(fetch)
      .mockImplementation(async (_url, init) =>
        init?.method === 'PUT'
          ? reply(503, { message: 'Feast Planner is down for a moment.' })
          : reply(200, stored),
      )

    await userEvent.click(await renderSection())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Feast Planner is down for a moment.',
    )
    expect(screen.getByRole('switch', REMIND)).not.toBeChecked()
    expect(screen.getByRole('switch', REMIND)).toHaveFocus()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })

  it('says so when the reminder can’t be loaded', async () => {
    jest.mocked(fetch).mockResolvedValue(reply(500))

    render(<NotificationsSection />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your reminder couldn’t be loaded. Refresh the page to try again.',
    )
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })

  it('says, while it’s on, that it won’t come to a device without notifications, beside the way to turn them on', async () => {
    stored = { on: true, hour: 7, timeZone: 'America/Chicago' }
    pushIs('off')

    await renderSection()

    expect(screen.getByText(OFF_HERE)).toBeInTheDocument()
    const device = within(screen.getByRole('group', { name: 'This device' }))
    expect(
      device.getByRole('button', { name: 'Turn on notifications' }),
    ).toBeInTheDocument()
  })

  it('says nothing more once notifications are on for the device', async () => {
    stored = { on: true, hour: 7, timeZone: 'America/Chicago' }
    pushIs('on')

    await renderSection()

    expect(screen.queryByText(OFF_HERE)).not.toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'This device' })).getByRole(
        'button',
        { name: 'Turn off' },
      ),
    ).toBeInTheDocument()
  })

  it('says the reminder can’t be sent when the app can’t send notifications', async () => {
    stored = { on: true, hour: 7, timeZone: 'America/Chicago' }

    await renderSection()

    expect(
      screen.getByText(
        'Notifications aren’t available right now, so the reminder can’t be sent.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('group', { name: 'This device' }),
    ).not.toBeInTheDocument()
  })
})
