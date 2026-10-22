import { fireEvent, render, screen } from '@testing-library/react'
import { RecipePicture } from './recipe-picture'

const PIE = 'https://example.com/pie.jpg'

// The placeholder is drawn, so it has no role of its own to find it by
const pot = (container: HTMLElement) =>
  container.querySelector('svg.lucide-cooking-pot')

describe('components/recipe/recipe-picture', () => {
  it('shows the recipe’s photo, filling its frame', () => {
    const { container } = render(
      <RecipePicture src={PIE} alt='Apple pie' sizes='64px' />,
    )

    const photo = screen.getByRole('img', { name: 'Apple pie' })
    expect(photo).toHaveAttribute(
      'src',
      expect.stringContaining(encodeURIComponent(PIE)),
    )
    expect(photo).toHaveClass('object-cover')
    expect(pot(container)).not.toBeInTheDocument()
  })

  it('has no text for screen readers, as the title beside it says it', () => {
    render(<RecipePicture src={PIE} sizes='64px' />)

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByRole('presentation')).toHaveAttribute('alt', '')
  })

  it('shows a cooking pot for a recipe without a photo', () => {
    const { container } = render(
      <RecipePicture src='' sizes='64px' iconClassName='size-6' />,
    )

    expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
    expect(pot(container)).toHaveClass('size-6')
  })

  it('shows a cooking pot when the photo won’t load', () => {
    const { container } = render(
      <RecipePicture src={PIE} alt='Apple pie' sizes='64px' />,
    )

    fireEvent.error(screen.getByRole('img', { name: 'Apple pie' }))

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(pot(container)).toBeInTheDocument()
  })

  it('tries again when the recipe gets another photo', () => {
    const { rerender } = render(
      <RecipePicture src={PIE} alt='Apple pie' sizes='64px' />,
    )
    fireEvent.error(screen.getByRole('img', { name: 'Apple pie' }))

    rerender(
      <RecipePicture
        src='https://example.com/tart.jpg'
        alt='Apple pie'
        sizes='64px'
      />,
    )

    expect(screen.getByRole('img', { name: 'Apple pie' })).toBeInTheDocument()
  })
})
