import { act, renderHook } from '@testing-library/react'
import { useLinkImport } from './use-link-import'

describe('components/recipe/recipe-import/use-link-import', () => {
  // With the paste box, a chat link opens it: RecipeImport's tests show it
  it('says a link to a chat with an assistant isn’t a recipe, without the paste box, fetching nothing', async () => {
    const fetchMock = jest.fn()
    globalThis.fetch = fetchMock
    const { result } = renderHook(() => useLinkImport(jest.fn()))

    act(() =>
      result.current.onChange({
        target: { value: 'https://chatgpt.com/share/abc' },
      } as never),
    )
    await act(async () =>
      result.current.onSubmit({ preventDefault: jest.fn() } as never),
    )

    expect(result.current.failure).toEqual({
      message:
        "That's a link to the chat, not the recipe. Open the chat, copy your assistant's answer with the recipe in it, and paste that here.",
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
