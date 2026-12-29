import { createRef } from 'react'
import { render, screen } from '@testing-library/react'
import { PageEndRoom } from './page-end-room'
import { watchResizes } from './resize-test-utils'

describe('components/recipe/page-end-room', () => {
  it('goes at the very end of the page, after the footer, as tall as the control', () => {
    const resize = watchResizes()
    const control = createRef<HTMLParagraphElement>()
    render(
      <>
        <main>
          <p ref={control}>Control</p>
          <PageEndRoom control={control} className='md:hidden' />
        </main>
        <footer />
      </>,
    )
    const room = document.body.lastElementChild

    expect(room?.previousElementSibling).toContainElement(
      screen.getByRole('contentinfo'),
    )
    expect(room).toHaveAttribute('aria-hidden', 'true')
    expect(room).toHaveClass('md:hidden', 'print:hidden')

    resize(screen.getByText('Control'), 48)
    expect(room).toHaveStyle({ height: '48px' })

    // It grows with the control, as when the control's text wraps
    resize(screen.getByText('Control'), 173)
    expect(room).toHaveStyle({ height: '173px' })
  })
})
