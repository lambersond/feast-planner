import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RecipeImport } from './recipe-import'

const imported = {
  recipe: { title: 'Soup' },
  warnings: [],
  found: true,
}

function mockFetch(status: number, body: unknown) {
  const fetchMock = jest.fn().mockResolvedValue({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  })
  globalThis.fetch = fetchMock
  return fetchMock
}

describe('components/recipe/recipe-import', () => {
  it('imports the link that is submitted', async () => {
    const fetchMock = mockFetch(200, imported)
    const onImported = jest.fn()
    render(<RecipeImport onImported={onImported} onManual={jest.fn()} />)

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'https://soup.example.com/tomato',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    await waitFor(() => expect(onImported).toHaveBeenCalledWith(imported))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/recipe/import',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ url: 'https://soup.example.com/tomato' }),
      }),
    )
  })

  it('imports as soon as a link is pasted', async () => {
    mockFetch(200, imported)
    const onImported = jest.fn()
    render(<RecipeImport onImported={onImported} onManual={jest.fn()} />)

    fireEvent.paste(screen.getByLabelText('Recipe link'), {
      clipboardData: { getData: () => 'https://soup.example.com/tomato' },
    })

    await waitFor(() => expect(onImported).toHaveBeenCalled())
    expect(screen.getByLabelText('Recipe link')).toHaveValue(
      'https://soup.example.com/tomato',
    )
  })

  it('finds the link in a pasted share message', async () => {
    const fetchMock = mockFetch(200, imported)
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    fireEvent.paste(screen.getByLabelText('Recipe link'), {
      clipboardData: {
        getData: () => 'Look at this Pin! https://pin.it/3xAmPle',
      },
    })

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0][1].body).toBe(
      JSON.stringify({ url: 'https://pin.it/3xAmPle' }),
    )
    expect(screen.getByLabelText('Recipe link')).toHaveValue(
      'https://pin.it/3xAmPle',
    )
  })

  it('adds https:// to a link typed without it', async () => {
    const fetchMock = mockFetch(200, imported)
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'soup.example.com/tomato',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0][1].body).toBe(
      JSON.stringify({ url: 'https://soup.example.com/tomato' }),
    )
  })

  it('says when what was entered is not a link', async () => {
    const fetchMock = mockFetch(200, imported)
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    await userEvent.type(screen.getByLabelText('Recipe link'), 'tomato soup')
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(
      await screen.findByText(/doesn’t look like a link/),
    ).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('explains a failed import and offers to fill it in manually', async () => {
    mockFetch(422, { error: 'HTTP_ERROR', message: 'That site blocked it.' })
    const onManual = jest.fn()
    render(<RecipeImport onImported={jest.fn()} onManual={onManual} />)

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'https://blocked.example.com/x',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(await screen.findByText('That site blocked it.')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Save it from your browser' }),
    ).not.toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Fill it in manually' }),
    )
    expect(onManual).toHaveBeenCalledWith('https://blocked.example.com/x')
  })

  it('offers to save from the browser when the site turned the import away', async () => {
    mockFetch(422, {
      error: 'REFUSED',
      message:
        "allrecipes.com blocked the import (HTTP 402). Some sites don't allow it.",
    })
    const onLeave = jest.fn()
    render(
      <RecipeImport
        onImported={jest.fn()}
        onManual={jest.fn()}
        onLeave={onLeave}
      />,
    )

    await userEvent.type(
      screen.getByLabelText('Recipe link'),
      'https://www.allrecipes.com/recipe/223042/chicken-parmesan/',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Import recipe' }))

    expect(
      await screen.findByText(/Your browser can still send the recipe/),
    ).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Save it from your browser' })
    expect(link).toHaveAttribute('href', '/save')
    await userEvent.click(link)
    expect(onLeave).toHaveBeenCalled()
  })

  it('waits for a link before importing', () => {
    render(<RecipeImport onImported={jest.fn()} onManual={jest.fn()} />)

    expect(screen.getByRole('button', { name: 'Import recipe' })).toBeDisabled()
  })
})
