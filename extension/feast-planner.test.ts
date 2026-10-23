import { readFileSync } from 'node:fs'
import path from 'node:path'
import { waitFor } from '@testing-library/react'

const ANSWER = { type: 'feast-planner:extension', version: '1.2.3' }

const heard: unknown[] = []

beforeAll(() => {
  Object.assign(globalThis, {
    chrome: { runtime: { getManifest: () => ({ version: '1.2.3' }) } },
  })
  globalThis.addEventListener('message', event => heard.push(event.data))
})

// Runs the content script as Chrome does, as a plain script on the page
function start() {
  const source = readFileSync(
    path.resolve('extension/feast-planner.js'),
    'utf8',
  )
  new Function(source)()
}

const ask = (data: unknown, source: Window | null = globalThis.window) =>
  globalThis.dispatchEvent(new MessageEvent('message', { data, source }))

describe('extension/feast-planner', () => {
  it('tells the page it’s installed as it starts, and whenever asked', async () => {
    start()
    await waitFor(() => expect(heard).toContainEqual(ANSWER))

    heard.length = 0
    ask({ type: 'feast-planner:extension?' })

    await waitFor(() => expect(heard).toContainEqual(ANSWER))
  })

  it('only answers the page’s own questions', async () => {
    const frame = document.createElement('iframe')
    document.body.append(frame)
    heard.length = 0

    // Such as from an ad in a frame
    ask({ type: 'feast-planner:extension?' }, frame.contentWindow)
    ask({ type: 'something-else' })

    await new Promise(resolve => setTimeout(resolve, 20))
    expect(heard).not.toContainEqual(ANSWER)
  })
})
