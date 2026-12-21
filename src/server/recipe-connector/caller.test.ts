/** @jest-environment node */
import { callerOf } from './caller'

const CAPABILITIES = 'io.modelcontextprotocol/clientCapabilities'
const INFO = 'io.modelcontextprotocol/clientInfo'

describe('server/recipe-connector/caller', () => {
  it('sees a client that can open links, and its name', () => {
    expect(
      callerOf({
        [CAPABILITIES]: { elicitation: { url: {}, form: {} } },
        [INFO]: { name: 'claude-ai', version: '1.0' },
      }),
    ).toEqual({ canOpenLinks: true, client: 'claude-ai' })
  })

  it.each([
    ['only forms', { [CAPABILITIES]: { elicitation: { form: {} } } }],
    ['an empty elicitation', { [CAPABILITIES]: { elicitation: {} } }],
    ['no capabilities', {}],
    ['no envelope', undefined],
  ])('shows no card to a client declaring %s', (_, envelope) => {
    expect(callerOf(envelope).canOpenLinks).toBe(false)
  })

  it.each([
    [
      'a link capability that isn’t an object',
      { [CAPABILITIES]: { elicitation: { url: true } } },
    ],
    ['a name that isn’t text', { [INFO]: { name: 7 } }],
    ['an envelope that isn’t an object', 'claude'],
  ])('trusts nothing from %s', (_, envelope) => {
    expect(callerOf(envelope)).toEqual({ canOpenLinks: false, client: '' })
  })

  it('cuts a long name to 60 characters', () => {
    expect(callerOf({ [INFO]: { name: 'x'.repeat(100) } }).client).toBe(
      'x'.repeat(60),
    )
  })
})
