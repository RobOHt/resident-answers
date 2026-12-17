/** Builds the MCP server and the Node data provider. mcp/server.ts starts it over stdio. */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { STERLING_HEIGHTS } from '../src/city/sterling-heights';
import { createProvider, type DataName } from '../src/core/provider';
import { TOOL_SPECS } from '../src/core/tool-specs';
import {
  cityNoticesTool,
  deckRulesTool,
  facilityStatusTool,
  findAddressTool,
  permitTool,
  resolveDate,
  trashPickupTool,
  zoningTool,
  type DataProvider,
} from '../src/core/tools';
import type { ToolResult } from '../src/core/types';
import { findDates } from '../src/nlu/dates';

const HERE = dirname(fileURLToPath(import.meta.url));
const LOCAL_DATA = join(HERE, '..', 'web', 'public', 'data');
const REMOTE_DATA = process.env.RESIDENT_ANSWERS_DATA_URL ?? 'https://roboht.github.io/resident-answers/data';

/** RESIDENT_ANSWERS_REPLAY=2026-12-16 serves the notices captured that evening, for reproducible runs. */
const REPLAY = process.env.RESIDENT_ANSWERS_REPLAY;

async function load(name: DataName): Promise<unknown> {
  if (REPLAY && name === 'notices') {
    return JSON.parse(await readFile(join(LOCAL_DATA, 'replay', REPLAY, 'notices.json'), 'utf8'));
  }
  if (REMOTE_DATA !== 'local') {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${REMOTE_DATA}/${name}.json?t=${Date.now()}`, { signal: controller.signal });
      clearTimeout(t);
      if (res.ok) return await res.json();
    } catch {
      // fall through to the local copy
    }
  }
  return JSON.parse(await readFile(join(LOCAL_DATA, `${name}.json`), 'utf8'));
}

/** RESIDENT_ANSWERS_NOW=2026-12-16T19:07:00-05:00 pins the clock, so "tomorrow" means 17 December. */
function envNow(): (() => Date) | undefined {
  const v = process.env.RESIDENT_ANSWERS_NOW;
  if (!v || Number.isNaN(Date.parse(v))) return undefined;
  const fixed = new Date(v);
  return () => fixed;
}

export function nodeProvider(now?: () => Date): DataProvider {
  return createProvider({ city: STERLING_HEIGHTS, fetch: (url, init) => fetch(url, init), load, now: now ?? envNow() });
}

const ANNOTATIONS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function spec(name: string) {
  const s = TOOL_SPECS.find((t) => t.name === name);
  if (!s) throw new Error(`No spec for ${name}`);
  return { title: s.title, description: s.description, annotations: { title: s.title, ...ANNOTATIONS } };
}

function reply(r: ToolResult<unknown>) {
  const body = { ok: r.ok, ...(r.error ? { error: r.error } : {}), data: r.data ?? null, sources: r.sources, warnings: r.warnings };
  return { content: [{ type: 'text' as const, text: JSON.stringify(body, null, 2) }], isError: !r.ok };
}

const dateHelp = "A date such as 2026-12-17, or words like 'tomorrow', 'Thursday' or 'Dec 17'. Defaults to today in Sterling Heights (America/Detroit).";

export function buildServer(dp: DataProvider = nodeProvider()): McpServer {
  const server = new McpServer({ name: 'resident-answers', version: '0.1.0' });

  server.registerTool(
    'find_address',
    { ...spec('find_address'), inputSchema: { address: z.string().min(3).describe('House number and street, for example "40555 Utica Road".') } },
    async ({ address }) => reply(await findAddressTool(dp, { address })),
  );

  server.registerTool(
    'city_notices',
    { ...spec('city_notices'), inputSchema: { date: z.string().optional().describe(dateHelp) } },
    async ({ date }) => reply(await cityNoticesTool(dp, { date: date ? resolveDate(dp, date) : undefined })),
  );

  server.registerTool(
    'facility_status',
    {
      ...spec('facility_status'),
      inputSchema: {
        facility: z.string().describe('City Hall, DPW, Library, Community Center, Senior Center, Nature Center, Conservatory or Athletic Hub.'),
        date: z.string().optional().describe(dateHelp),
      },
    },
    async ({ facility, date }) => reply(await facilityStatusTool(dp, { facility, date: resolveDate(dp, date) })),
  );

  server.registerTool(
    'trash_pickup',
    {
      ...spec('trash_pickup'),
      inputSchema: {
        address: z.string().min(3).describe('House number and street in Sterling Heights.'),
        date: z.string().optional().describe(`${dateHelp} Returns the pickup in that date's week.`),
        holiday: z.string().optional().describe("A holiday to check, such as 'Christmas' or 'Thanksgiving'."),
      },
    },
    async ({ address, date, holiday }) => {
      let h: { date: string; name: string } | undefined;
      if (holiday) {
        const m = findDates(holiday, resolveDate(dp, undefined)).find((d) => d.kind === 'holiday');
        if (m) h = { date: m.date, name: m.text };
      }
      return reply(await trashPickupTool(dp, { address, date: date ? resolveDate(dp, date) : undefined, holiday: h }));
    },
  );

  server.registerTool(
    'zoning_lookup',
    { ...spec('zoning_lookup'), inputSchema: { address: z.string().min(3).describe('House number and street in Sterling Heights.') } },
    async ({ address }) => reply(await zoningTool(dp, { address })),
  );

  server.registerTool(
    'deck_rules',
    { ...spec('deck_rules'), inputSchema: { address: z.string().min(3).describe('House number and street in Sterling Heights.') } },
    async ({ address }) => reply(await deckRulesTool(dp, { address })),
  );

  server.registerTool(
    'permit_requirements',
    {
      ...spec('permit_requirements'),
      inputSchema: { project: z.enum(['deck', 'fence', 'shed', 'pool', 'driveway', 'roof']).describe('The kind of project.') },
    },
    async ({ project }) => reply(await permitTool(dp, { project })),
  );

  return server;
}
