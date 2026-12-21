import type {
  CallToolResult,
  InputRequiredResult,
  ProtocolEra,
  ServerContext,
} from '@modelcontextprotocol/server'

/** What a recipe still needs before Feast Planner takes it. */
export type ProblemCode =
  | 'no-title'
  | 'no-servings'
  | 'no-ingredients'
  | 'unnamed-ingredients'
  | 'no-amounts'
  | 'no-steps'

/** A problem with a recipe, and the line that tells the assistant what to ask. */
export type Problem = { code: ProblemCode; line: string }

/** What the AI app calling a tool said about itself in this request. */
export type CallerInfo = {
  /** Whether it can show a card that opens a link (URL elicitation). */
  canOpenLinks: boolean
  /** Its name, cut short, or '' when it gave none. */
  client: string
}

/** The parts of a tool call's request the tools read. */
export type ToolRequest = Pick<
  ServerContext['mcpReq'],
  '_meta' | 'envelope' | 'inputResponses' | 'droppedInputResponseKeys'
>

/** How a tool call ended, for the log. */
export type CallOutcome =
  | 'incomplete'
  | 'complete'
  | 'card'
  | 'text'
  | 'too-long'
  | 'opened'
  | 'declined'
  | 'cancelled'
  | 'dropped'

/** How send_to_feast_planner answers, and the outcome it logs. */
export type SendAnswer = {
  outcome: CallOutcome
  result: CallToolResult | InputRequiredResult
}

/** The log line for one tool call. It never holds recipe text. */
export type CallLog = {
  tool: string
  era: ProtocolEra
  client: string
  outcome: CallOutcome
  codes: ProblemCode[]
  /** How many ingredients and steps the recipe had, once tidied. */
  ingredients: number
  steps: number
  /** How long the link was, when one was made. */
  linkChars?: number
  /** The names, never the values, of the request's extra `_meta` keys. */
  metaKeys: string[]
}

/** The log line for one request to the recipe checker. */
export type RequestLog = {
  status: number
  /** The `Mcp-Method` and `Mcp-Name` headers. */
  method?: string
  name?: string
  era: ProtocolEra
  ms: number
  /** The request's declared Content-Length. */
  bytes?: number
  ua?: string
  /** The hostname of a refused request's Origin. */
  origin?: string
  /** Whether a tool refused the arguments it was sent. */
  validation?: true
}
