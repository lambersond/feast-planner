import { connectorResponse } from '@/server/recipe-connector'

// Ends slow or held-open requests, in seconds
export const maxDuration = 10

/**
 * The recipe checker people add to their own AI assistant (MCP). Only POST
 * is served, so Next answers other methods with 405.
 */
export function POST(request: Request) {
  return connectorResponse(request)
}
