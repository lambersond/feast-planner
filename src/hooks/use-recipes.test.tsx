import { act, render, screen } from '@testing-library/react'
import {
  RecipesProvider,
  useLoadRecipes,
  useRecipes,
  useRecipesStatus,
} from './use-recipes'

function mockRecipes(...titles: string[]) {
  globalThis.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve({
        recipes: titles.map((title, index) => ({ id: index + 1, title })),
      }),
  })
}

function Titles({ enabled }: Readonly<{ enabled: boolean }>) {
  useLoadRecipes(enabled)
  const status = useRecipesStatus()
  const titles = useRecipes().map(recipe => recipe.title)
  return <p>{`${status}: ${titles.join(', ')}`}</p>
}

const renderTitles = (enabled = true) =>
  render(
    <RecipesProvider>
      <Titles enabled={enabled} />
    </RecipesProvider>,
  )

describe('hooks/use-recipes', () => {
  it('loads the recipes once signed in', async () => {
    mockRecipes('Tomato Soup')
    renderTitles()

    expect(await screen.findByText('ready: Tomato Soup')).toBeInTheDocument()
  })

  it('refreshes when the tab comes back into view', async () => {
    mockRecipes('Tomato Soup')
    renderTitles()
    await screen.findByText('ready: Tomato Soup')

    mockRecipes('Tomato Soup', 'Chili')
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(
      await screen.findByText('ready: Tomato Soup, Chili'),
    ).toBeInTheDocument()
  })

  it('keeps the list when a refresh fails', async () => {
    mockRecipes('Tomato Soup')
    renderTitles()
    await screen.findByText('ready: Tomato Soup')

    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500 })
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(screen.getByText('ready: Tomato Soup')).toBeInTheDocument()
  })

  it('reports a failed first load', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'))
    renderTitles()

    expect(await screen.findByText('error:')).toBeInTheDocument()
  })

  it('forgets the recipes after signing out', async () => {
    mockRecipes('Tomato Soup')
    const { rerender } = renderTitles()
    await screen.findByText('ready: Tomato Soup')

    rerender(
      <RecipesProvider>
        <Titles enabled={false} />
      </RecipesProvider>,
    )

    expect(await screen.findByText('idle:')).toBeInTheDocument()
  })
})
