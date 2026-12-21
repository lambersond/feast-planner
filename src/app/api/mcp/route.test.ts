/** @jest-environment node */
import { POST } from './route'

jest.mock('server-only', () => ({}))

const ADDRESS = 'https://www.feastplanner.app/api/mcp'
const MODERN = '2026-07-28'
const LEGACY = '2025-11-25'
const LINK = /https:\/\/www\.feastplanner\.app\/from-assistant#r=[\w-]+/

const recipe = {
  title: 'Chili',
  servings: 6,
  ingredients: [{ amount: '1 can', name: 'beans' }],
  steps: [{ text: 'Simmer for an hour.' }],
}

// Every console method, so the test can see what was logged, and that no
// recipe text was
const consoleMethods = ['log', 'info', 'warn', 'error', 'debug'] as const
const spies = consoleMethods.map(method =>
  jest.spyOn(console, method).mockImplementation(() => {}),
)
const warn = spies[2]

const allLogged = () =>
  spies.flatMap(spy => spy.mock.calls.map(args => args.join(' '))).join('\n')

// The connector's log lines of one kind
const logLines = (line: string) =>
  warn.mock.calls
    .filter(([prefix]) => prefix === '[recipe-connector]')
    .map(([, json]) => JSON.parse(json as string))
    .filter(fields => fields.line === line)

type CallOptions = {
  capabilities?: Record<string, unknown>
  headers?: Record<string, string>
  extra?: Record<string, unknown>
}

const envelope = (capabilities: Record<string, unknown> = {}) => ({
  'io.modelcontextprotocol/protocolVersion': MODERN,
  'io.modelcontextprotocol/clientInfo': { name: 'test-client', version: '1' },
  'io.modelcontextprotocol/clientCapabilities': capabilities,
})

const post = (body: string, headers: Record<string, string> = {}) =>
  new Request(ADDRESS, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...headers,
    },
    body,
  })

// A 2026-07-28 request, with its envelope and standard headers
function modern(
  method: string,
  params: Record<string, unknown> = {},
  { capabilities, headers, extra }: CallOptions = {},
) {
  const name = typeof params.name === 'string' ? params.name : undefined
  return post(
    JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method,
      params: { ...params, ...extra, _meta: envelope(capabilities) },
    }),
    {
      'mcp-method': method,
      'mcp-protocol-version': MODERN,
      ...(name && { 'mcp-name': name }),
      ...headers,
    },
  )
}

const callTool = (
  name: string,
  args: Record<string, unknown>,
  options?: CallOptions,
) => modern('tools/call', { name, arguments: args }, options)

async function resultOf(response: Response) {
  const body = await response.json()
  return body.result
}

async function textOf(response: Response): Promise<string> {
  const result = await resultOf(response)
  return result.content[0].text
}

// A request on the 2025 handshake, which sends no envelope
const legacy = (body: Record<string, unknown>, version?: string) =>
  post(JSON.stringify({ jsonrpc: '2.0', ...body }), {
    ...(version && { 'mcp-protocol-version': version }),
  })

beforeEach(() => {
  process.env.RECIPE_CONNECTOR = 'on'
})

afterEach(() => {
  delete process.env.RECIPE_CONNECTOR
})

describe('POST /api/mcp', () => {
  it('answers 404 without reading the body while switched off', async () => {
    delete process.env.RECIPE_CONNECTOR
    const request = modern('tools/list')

    const response = await POST(request)

    expect(response.status).toBe(404)
    expect(request.bodyUsed).toBe(false)
  })

  it.each([
    [' on ', 200],
    ['On', 404],
    ['', 404],
  ])('is switched on only by "on": %j', async (value, status) => {
    process.env.RECIPE_CONNECTOR = value

    const response = await POST(modern('tools/list'))

    expect(response.status).toBe(status)
  })

  it.each(['https://evil.example', 'null'])(
    'refuses a request from a web page, with Origin %s',
    async origin => {
      const response = await POST(
        modern('tools/list', {}, { headers: { origin } }),
      )

      expect(response.status).toBe(403)
    },
  )

  it('refuses a body declared over 64 KiB without reading it', async () => {
    const response = await POST(
      post('{}', { 'content-length': '70000', 'mcp-method': 'tools/list' }),
    )

    expect(response.status).toBe(413)
  })

  it('stops reading a streamed body past 64 KiB', async () => {
    const body = new ReadableStream({
      start(controller) {
        for (let chunk = 0; chunk < 7; chunk++) {
          controller.enqueue(new TextEncoder().encode(' '.repeat(10_000)))
        }
        controller.close()
      },
    })
    const request = new Request(ADDRESS, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      duplex: 'half',
    } as RequestInit)

    const response = await POST(request)

    expect(response.status).toBe(413)
  })

  it('answers a body that broke off as unreadable', async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.error(new Error('Connection reset'))
      },
    })
    const request = new Request(ADDRESS, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      duplex: 'half',
    } as RequestInit)

    const response = await POST(request)

    expect(response.status).toBe(400)
  })

  it('takes only JSON', async () => {
    const response = await POST(
      post('{}', { 'content-type': 'text/plain', 'mcp-method': 'tools/list' }),
    )

    expect(response.status).toBe(415)
  })

  it('lists exactly its two read-only tools, briefly, and says they never change', async () => {
    const { tools } = await resultOf(await POST(modern('tools/list')))
    const discover = await resultOf(await POST(modern('server/discover')))

    expect(
      tools.map(({ name, annotations }: Record<string, unknown>) => ({
        name,
        annotations,
      })),
    ).toEqual([
      {
        name: 'check_recipe',
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      {
        name: 'send_to_feast_planner',
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
    ])
    expect(Buffer.byteLength(JSON.stringify(tools))).toBeLessThanOrEqual(4200)
    expect(discover.capabilities.tools).toEqual({ listChanged: false })
  })

  it('shows Claude a card, then answers how the person left it', async () => {
    const capabilities = { elicitation: { url: {} } }
    const send = (inputResponses?: unknown) =>
      POST(
        callTool('send_to_feast_planner', recipe, {
          capabilities,
          extra: inputResponses ? { inputResponses } : {},
        }),
      )

    const card = await resultOf(await send())
    const opened = await textOf(await send({ open: { action: 'accept' } }))
    const closed = await textOf(await send({ open: { action: 'cancel' } }))
    const wrapped = await textOf(
      await send({
        open: { method: 'elicitation/create', result: { action: 'accept' } },
      }),
    )

    expect(card).toMatchObject({
      resultType: 'input_required',
      inputRequests: {
        open: { method: 'elicitation/create', params: { mode: 'url' } },
      },
    })
    expect(card.inputRequests.open.params.url).toMatch(LINK)
    expect(opened).toMatch(/^The user chose to open the recipe/)
    expect(closed).toMatch(/^The card closed before the user answered/)
    expect(closed).toMatch(LINK)
    expect(wrapped).toMatch(/^Give the user this link\./)
    expect(wrapped).toMatch(LINK)
  })

  it('tells the assistant how to send servings it sent as text', async () => {
    const response = await POST(
      callTool('check_recipe', { ...recipe, servings: '6' }),
    )

    expect(await resultOf(response)).toMatchObject({
      isError: true,
      content: [
        {
          text: 'Input validation error: Invalid arguments for tool check_recipe: servings: Give servings as a whole number, like 4. Ask the user how many people it serves.',
        },
      ],
    })
    expect(logLines('req')).toEqual([
      expect.objectContaining({ status: 200, validation: true }),
    ])
  })

  it('refuses a tool call without its Mcp-Name header', async () => {
    const request = callTool('check_recipe', recipe)
    const headers = new Headers(request.headers)
    headers.delete('mcp-name')

    const response = await POST(
      new Request(ADDRESS, {
        method: 'POST',
        headers,
        body: await request.text(),
      }),
    )

    expect(response.status).toBe(400)
    expect(logLines('error')).toEqual([
      expect.objectContaining({ code: 'name-header-missing' }),
    ])
  })

  it('serves an app on the 2025 handshake, with the link in a stream', async () => {
    const initialized = await POST(
      legacy({
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: LEGACY,
          capabilities: {},
          clientInfo: { name: 'old-client', version: '1' },
        },
      }),
    )
    const called = await POST(
      legacy(
        {
          id: 2,
          method: 'tools/call',
          params: { name: 'send_to_feast_planner', arguments: recipe },
        },
        LEGACY,
      ),
    )

    expect(initialized.status).toBe(200)
    expect(await initialized.text()).toContain(LEGACY)
    expect(called.status).toBe(200)
    expect(called.headers.get('content-type')).toMatch(/^text\/event-stream/)
    expect(await called.text()).toMatch(LINK)
    expect(logLines('call')).toEqual([
      expect.objectContaining({ era: 'legacy', outcome: 'text' }),
    ])
  })

  it('refuses a batch, which would run many tool calls in one request', async () => {
    const calls = [1, 2].map(id => ({
      jsonrpc: '2.0',
      id,
      method: 'tools/call',
      params: { name: 'send_to_feast_planner', arguments: recipe },
    }))

    const response = await POST(
      post(`\n ${JSON.stringify(calls)}`, { 'mcp-protocol-version': LEGACY }),
    )

    const answer = await response.json()
    expect(response.status).toBe(400)
    expect(answer).toMatchObject({ jsonrpc: '2.0', error: { code: -32_600 } })
    expect(answer.id).toBeNull()
    expect(logLines('call')).toEqual([])
    expect(logLines('req')).toEqual([expect.objectContaining({ status: 400 })])
  })

  it('never logs recipe text, from a recipe, a broken body or a tool name', async () => {
    const MARKER = 'Zebra7Marker'
    const marked = {
      ...recipe,
      title: MARKER,
      ingredients: [{ name: `${MARKER} beans` }],
    }

    const responses = [
      await POST(callTool('check_recipe', marked)),
      await POST(callTool('send_to_feast_planner', marked)),
      await POST(
        post(
          `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"${MARKER}`,
          {
            'mcp-method': 'tools/call',
            'mcp-protocol-version': MODERN,
          },
        ),
      ),
      await POST(
        modern(
          'tools/call',
          { name: MARKER, arguments: marked },
          { headers: { 'mcp-name': 'check_recipe' } },
        ),
      ),
    ]

    expect(responses.map(({ status }) => status)).toEqual([200, 200, 400, 400])
    expect(logLines('req')).toHaveLength(4)
    expect(allLogged()).not.toContain(MARKER)
  })
})
