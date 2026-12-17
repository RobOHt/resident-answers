/**
 * MCP server for the resident answer tools. Run it with `npx tsx mcp/server.ts` (stdio), or add it to an
 * assistant with `claude mcp add resident-answers -- npx tsx mcp/server.ts`.
 *
 * Data comes from the published site, which a scheduled job refreshes every 15 minutes, and falls back to the
 * copies in this repository when the site cannot be reached. Set RESIDENT_ANSWERS_DATA_URL=local to use only
 * the local copies. Every tool only reads public data and is annotated read only and idempotent.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { buildServer } from './build';

const server = buildServer();
await server.connect(new StdioServerTransport());
