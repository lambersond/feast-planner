/** @jest-environment node */
import { gzipSync } from 'node:zlib'
import { unzipText, zipText } from './zipped-text'

describe('utils/zipped-text', () => {
  it('unzips what it zipped, in characters a link can carry', async () => {
    const text = JSON.stringify({
      title: 'Crème brûlée',
      note: '½ cup at 325°F',
    })

    const data = await zipText(text)

    expect(data).toMatch(/^[\w-]+$/)
    await expect(unzipText(data, 1000)).resolves.toBe(text)
  })

  it('refuses data that unzips to more than it allows', async () => {
    const bomb = gzipSync(' '.repeat(100_000)).toString('base64url')

    await expect(unzipText(bomb, 65_536)).rejects.toThrow(
      'The text is too big to unzip',
    )
  })

  it('refuses data that isn’t zipped', async () => {
    const plain = Buffer.from('not zipped').toString('base64url')

    await expect(unzipText(plain, 1000)).rejects.toThrow()
  })
})
