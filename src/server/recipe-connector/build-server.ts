import { McpServer, type McpRequestContext } from '@modelcontextprotocol/server'
import {
  CHECK_RECIPE,
  CHECK_RECIPE_TOOL,
  SEND_RECIPE,
  SEND_RECIPE_TOOL,
  SERVER_INFO,
} from './constants'
import { sdkLogger } from './log'
import { checkRecipeResult, sendRecipeResult } from './tools'
import { assistantRecipeSchema } from '@/schemas/assistant-recipe-schema'

/**
 * The recipe checker's MCP server, made fresh for each request in the
 * protocol era it's served in, with its two tools.
 */
export function buildServer({ era }: McpRequestContext): McpServer {
  const server = new McpServer(SERVER_INFO, {
    // The tools never change, so clients have no reason to keep a stream
    // open to hear that they did
    capabilities: { tools: { listChanged: false } },
    logger: sdkLogger,
  })
  server.registerTool(
    CHECK_RECIPE,
    { ...CHECK_RECIPE_TOOL, inputSchema: assistantRecipeSchema },
    (recipe, { mcpReq }) => checkRecipeResult(recipe, era, mcpReq),
  )
  server.registerTool(
    SEND_RECIPE,
    { ...SEND_RECIPE_TOOL, inputSchema: assistantRecipeSchema },
    (recipe, { mcpReq }) => sendRecipeResult(recipe, era, mcpReq),
  )
  return server
}
