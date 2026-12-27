import { render, screen, within } from '@testing-library/react'
import { usePathname } from 'next/navigation'
import { renderToString } from 'react-dom/server'
import { SiteFooter } from './site-footer'

jest.mock('next/navigation', () => ({ usePathname: jest.fn() }))

const at = (pathname: string) =>
  jest.mocked(usePathname).mockReturnValue(pathname)

const footerNav = () =>
  within(screen.getByRole('navigation', { name: 'Footer' }))

beforeEach(() => at('/'))

describe('components/site-footer/site-footer', () => {
  it('says whose it is, in the visitor’s year', () => {
    render(<SiteFooter supportLink={false} />)

    expect(
      screen.getByText(
        `Copyright © Feast Planner ${new Date().getFullYear()}.`,
      ),
    ).toBeInTheDocument()
  })

  it('leaves the year out of the page the server renders', () => {
    expect(renderToString(<SiteFooter supportLink={false} />)).toContain(
      'Copyright © Feast Planner.',
    )
  })

  it.each([
    ['isn’t', false, []],
    ['is', true, [['Support the Product', '/support']]],
  ])(
    'leads to About and the privacy policy, and to the support page when support %s set up',
    (_, supportLink, support) => {
      render(<SiteFooter supportLink={supportLink} />)

      expect(
        footerNav()
          .getAllByRole('link')
          .map(link => [link.textContent, link.getAttribute('href')]),
      ).toEqual([
        ['About', '/about'],
        ['Privacy policy', '/privacy'],
        ...support,
      ])
    },
  )

  it('marks the page you’re on', () => {
    at('/support')
    render(<SiteFooter supportLink />)

    expect(
      footerNav()
        .getAllByRole('link', { current: 'page' })
        .map(link => link.textContent),
    ).toEqual(['Support the Product'])
  })

  it('isn’t on the planner, whose own bar along the bottom would cover it', () => {
    at('/plan')
    const { container } = render(<SiteFooter supportLink />)

    expect(container).toBeEmptyDOMElement()
  })

  it('stays off paper', () => {
    render(<SiteFooter supportLink />)

    expect(screen.getByRole('contentinfo')).toHaveClass('print:hidden')
  })
})
