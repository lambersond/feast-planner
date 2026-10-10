import { screen, useUser } from '@test-utils'
import { LoadingButton } from './loading-button'

describe('components/common/button/loading-button', () => {
  it('renders nothing without edit access', () => {
    const { container } = useUser(<LoadingButton>Copy link</LoadingButton>)

    expect(container).toBeEmptyDOMElement()
  })

  it('confirms once its action finishes', async () => {
    const { user } = useUser(
      <LoadingButton hasEdit loadedText='Link copied' onClick={jest.fn()}>
        Copy link
      </LoadingButton>,
    )

    await user.click(screen.getByRole('button', { name: 'Copy link' }))

    expect(await screen.findByText('Link copied')).toBeInTheDocument()
  })

  it('goes back to normal, without confirming, when its action fails', async () => {
    const { user } = useUser(
      <LoadingButton
        hasEdit
        loadedText='Link copied'
        onClick={() => Promise.reject(new Error('Clipboard blocked'))}
      >
        Copy link
      </LoadingButton>,
    )

    await user.click(screen.getByRole('button', { name: 'Copy link' }))

    expect(
      await screen.findByRole('button', { name: 'Copy link' }),
    ).toBeEnabled()
    expect(screen.queryByText('Link copied')).not.toBeInTheDocument()
  })
})
