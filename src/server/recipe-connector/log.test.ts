/** @jest-environment node */
import { logCall, logRequest, metaKeysOf, reportError, sdkLogger } from './log'

const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})

// The fields of the one line written
function written() {
  expect(warn).toHaveBeenCalledTimes(1)
  const [prefix, json] = warn.mock.calls[0]
  expect(prefix).toBe('[recipe-connector]')
  return JSON.parse(json as string)
}

const toolAnswer = (text: string, isError = true) =>
  Response.json({
    jsonrpc: '2.0',
    id: 1,
    result: { content: [{ type: 'text', text }], isError },
  })

describe('server/recipe-connector/log', () => {
  it('logs a request’s headers cut to 60 characters', async () => {
    const request = new Request('https://x/api/mcp', {
      method: 'POST',
      headers: {
        'content-length': '512',
        'mcp-method': 'tools/call',
        'mcp-name': 'check_recipe',
        'mcp-protocol-version': '2026-07-28',
        'user-agent': 'u'.repeat(100),
      },
    })

    await logRequest(request, new Response(undefined, { status: 202 }), 0)

    expect(written()).toEqual({
      line: 'req',
      status: 202,
      method: 'tools/call',
      name: 'check_recipe',
      era: 'modern',
      ms: expect.any(Number),
      bytes: 512,
      ua: 'u'.repeat(60),
    })
  })

  it.each([
    ['https://evil.example', 'evil.example'],
    ['null', 'null'],
  ])('names the Origin %s of a refused request', async (origin, logged) => {
    const request = new Request('https://x/api/mcp', { headers: { origin } })

    await logRequest(request, new Response(undefined, { status: 403 }), 0)

    expect(written()).toMatchObject({ era: 'legacy', origin: logged })
  })

  it.each([
    [
      'refused arguments',
      toolAnswer('Input validation error: servings: …'),
      true,
    ],
    ['an answer that worked', toolAnswer('Complete: …', false), undefined],
  ])('flags a tools/call answer with %s', async (_, response, validation) => {
    const request = new Request('https://x/api/mcp', {
      headers: { 'mcp-method': 'tools/call' },
    })

    await logRequest(request, response, 0)

    expect(written().validation).toBe(validation)
    await expect(response.json()).resolves.toHaveProperty('result')
  })

  it('logs a tool call', () => {
    const call = {
      tool: 'check_recipe',
      era: 'modern' as const,
      client: 'claude-ai',
      outcome: 'incomplete' as const,
      codes: ['no-servings' as const],
      ingredients: 3,
      steps: 2,
      metaKeys: ['openai/locale'],
    }

    logCall(call)

    expect(written()).toEqual({ line: 'call', ...call })
  })

  it('names extra _meta keys, never their values, and at most 10', () => {
    const meta = Object.fromEntries(
      Array.from({ length: 12 }, (_, index) => [`key${index}`, 'Paris']),
    )

    const keys = metaKeysOf({
      'io.modelcontextprotocol/related-task': {},
      [`openai/${'x'.repeat(80)}`]: 'secret',
      ...meta,
    })

    expect(keys).toHaveLength(10)
    expect(keys[0]).toBe(`openai/${'x'.repeat(53)}`)
    expect(keys.join(',')).not.toMatch(/Paris|secret|modelcontextprotocol/)
    expect(metaKeysOf()).toEqual([])
  })

  it.each([
    [
      'Rejected inbound request (name-header-missing): mcp-name must be "(soup)"',
      { name: 'Error', code: 'name-header-missing' },
    ],
    ['Unexpected token in JSON: "(diced onion)"', { name: 'Error' }],
  ])(
    'logs an error’s name and code, never its message: %s',
    (message, fields) => {
      reportError(new Error(message))

      expect(written()).toEqual({ line: 'error', ...fields })
    },
  )

  it('logs the SDK’s warnings cut to 200 characters', () => {
    sdkLogger.warn?.('w'.repeat(300), { detail: 'dropped' })

    expect(written()).toEqual({ line: 'sdk', message: 'w'.repeat(200) })
  })
})
