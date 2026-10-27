import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import manifest from '@/app/manifest'

// The page the service worker keeps, and shows when a page can't load
const OFFLINE_PAGE = readFileSync(path.resolve('public/offline.html'), 'utf8')

// The browser's address for the page, as its script sees it
const location = { reload: jest.fn() }

// Opens the offline page as a browser does, with its own script running
function openOfflinePage() {
  const page = new DOMParser().parseFromString(OFFLINE_PAGE, 'text/html')
  document.head.replaceChildren(...page.head.childNodes)
  document.body.replaceChildren(...page.body.childNodes)
  const context = vm.createContext({ document, location })
  for (const script of document.querySelectorAll('script')) {
    vm.runInContext(script.textContent, context)
  }
}

// A colour as the browser works it out
const rgb = (hex: string) =>
  `rgb(${[1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16)).join(', ')})`

beforeEach(openOfflinePage)

describe('public/offline.html', () => {
  it('says the phone’s offline, and what to do', () => {
    expect(
      screen.getByRole('heading', { level: 1, name: 'You’re offline' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Feast Planner needs a connection. Check yours and try again.',
      ),
    ).toBeInTheDocument()
  })

  it('loads the page again when Try again is tapped', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(location.reload).toHaveBeenCalledTimes(1)
  })

  it('is in the app’s dark colours, with light text', () => {
    const { backgroundColor, color } = getComputedStyle(document.body)

    expect(backgroundColor).toBe(rgb(manifest().background_color!))
    // The dark theme's --color-text-primary, in globals.css
    expect(color).toBe(rgb('#f6eedf'))
  })

  it('uses nothing from elsewhere, as it’s shown without a connection', () => {
    expect(document.querySelectorAll('[src], [href], [srcset]')).toHaveLength(0)
    for (const style of document.querySelectorAll('style')) {
      expect(style.textContent).not.toMatch(/url\(|@import/)
    }
  })
})
