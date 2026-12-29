import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NewIdeas } from './new-ideas'
import { useModals } from '@/hooks/use-modals'

jest.mock('@/hooks/use-modals', () => ({ useModals: jest.fn() }))

const PROMPT = `Recipe helper for Feast Planner

Also at home: Eggs, Rice

End of Feast Planner instructions`

const onSaved = jest.fn()

const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  jest
    .mocked(useModals)
    .mockReturnValue({ openModal: jest.fn(), closeModal: jest.fn() })
})

describe('components/pantry/new-ideas', () => {
  it('copies the pantry for the person’s own AI, and says so', async () => {
    const user = userEvent.setup()
    render(<NewIdeas prompt={PROMPT} onSaved={onSaved} />)

    await user.click(button('Copy pantry for your AI'))

    await expect(navigator.clipboard.readText()).resolves.toBe(PROMPT)
    expect(button('Copied')).toBeInTheDocument()
    expect(screen.getByText('Pantry copied.')).toHaveAttribute('role', 'status')
  })

  it('shows the pantry to copy by hand when the browser won’t copy it', async () => {
    const user = userEvent.setup()
    jest
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValue(new Error('Not allowed'))
    render(<NewIdeas prompt={PROMPT} onSaved={onSaved} />)

    await user.click(button('Copy pantry for your AI'))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your browser didn’t let Feast Planner copy your pantry. Copy it from the box below.',
    )
    expect(
      screen.getByRole('textbox', { name: 'Your pantry for your AI' }),
    ).toHaveValue(PROMPT)
    expect(button('Copy pantry for your AI')).toBeInTheDocument()
  })
})
