import { render, screen } from '@testing-library/react'
import { BrowserHintLinks } from './browser-hint-links'

describe('components/recipe/recipe-import/browser-hint-links', () => {
  it('opens only a web page’s link for the extension to read', () => {
    render(
      <>
        <BrowserHintLinks
          way={{ kind: 'extension' }}
          link='https://soup.example.com/tomato'
        />
        <BrowserHintLinks
          way={{ kind: 'extension' }}
          link='javascript:alert(1)'
        />
      </>,
    )

    expect(screen.getAllByRole('link', { name: 'Open the recipe' })).toEqual([
      expect.objectContaining({ href: 'https://soup.example.com/tomato' }),
    ])
  })
})
