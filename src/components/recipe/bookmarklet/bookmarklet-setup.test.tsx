import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BookmarkletSetup } from './bookmarklet-setup'
import { bookmarkletFor } from '@/utils/bookmarklet'

const BOOKMARKLET = bookmarkletFor('http://localhost')

describe('components/recipe/bookmarklet', () => {
  it('gives the bookmarks bar the bookmarklet for this Feast Picker', () => {
    render(<BookmarkletSetup />)

    expect(
      screen.getByRole('link', { name: 'Save to Feast Picker' }),
    ).toHaveAttribute('href', BOOKMARKLET)
  })

  it('says to drag it when it’s clicked here', async () => {
    render(<BookmarkletSetup />)

    await userEvent.click(
      screen.getByRole('link', { name: 'Save to Feast Picker' }),
    )

    expect(screen.getByRole('status')).toHaveTextContent(
      'Drag the button to your bookmarks bar rather than clicking it here.',
    )
  })

  it('copies the bookmark for phones', async () => {
    const user = userEvent.setup()
    render(<BookmarkletSetup />)

    await user.click(screen.getByRole('button', { name: 'Copy bookmark' }))

    await expect(navigator.clipboard.readText()).resolves.toBe(BOOKMARKLET)
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Copied. Now bookmark this page',
    )
  })

  it('says when the browser won’t copy it', async () => {
    const user = userEvent.setup()
    jest
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValue(new Error('Not allowed'))
    render(<BookmarkletSetup />)

    await user.click(screen.getByRole('button', { name: 'Copy bookmark' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your browser didn’t let Feast Picker copy it. Try again.',
    )
  })

  it('puts its headings under the page’s own', () => {
    render(<BookmarkletSetup headingLevel={3} />)

    expect(
      screen.getByRole('heading', { level: 3, name: 'On a computer' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 3, name: 'On a phone or tablet' }),
    ).toBeInTheDocument()
  })
})
