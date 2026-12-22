import { render, screen } from '@testing-library/react'
import { notFound } from 'next/navigation'
import ConnectAiPage, { generateMetadata } from './page'

jest.mock('server-only', () => ({}))
jest.mock('next/navigation', () => ({
  notFound: jest.fn(() => {
    throw new Error('NEXT_HTTP_ERROR_FALLBACK;404')
  }),
}))

// The install link the connector test hands out, to the character
const ADD_TO_CLAUDE =
  'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Feast%20Planner&connectorUrl=https%3A%2F%2Fwww.feastplanner.app%2Fapi%2Fmcp'

const setup = (app: string) => screen.getByText(app).closest('details')

afterEach(() => {
  delete process.env.RECIPE_CONNECTOR
})

// Which values turn the switch on is checked with the recipe checker, in
// src/app/api/mcp/route.test.ts, as both read it the same way
describe('app/connect-ai', () => {
  it('is not found while the recipe checker is off', () => {
    delete process.env.RECIPE_CONNECTOR

    expect(() => ConnectAiPage()).toThrow('NEXT_HTTP_ERROR_FALLBACK;404')
    expect(notFound).toHaveBeenCalled()
    // The 404 falls back to the site's title, rather than naming this page
    expect(generateMetadata()).toEqual({})
  })

  it('shows how to add Feast Planner to Claude, with its install link', () => {
    process.env.RECIPE_CONNECTOR = 'on'

    render(<ConnectAiPage />)

    expect(
      screen.getByRole('heading', { name: 'Connect your AI', level: 1 }),
    ).toBeInTheDocument()
    const addToClaude = screen.getByRole('link', { name: 'Add to Claude' })
    expect(addToClaude).toHaveAttribute('href', ADD_TO_CLAUDE)
    expect(addToClaude).toHaveAttribute('target', '_blank')
    // Once for Claude, if the link doesn't work, and once for ChatGPT
    expect(
      screen.getAllByText('https://www.feastplanner.app/api/mcp'),
    ).toHaveLength(2)
  })

  it('opens on Claude’s steps, with ChatGPT’s folded away and no Gemini', () => {
    process.env.RECIPE_CONNECTOR = 'on'

    render(<ConnectAiPage />)

    expect(setup('Claude')).toHaveAttribute('open')
    expect(setup('ChatGPT')).not.toHaveAttribute('open')
    expect(screen.queryByText(/Gemini/)).not.toBeInTheDocument()
  })
})
