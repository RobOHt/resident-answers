import { readFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';
import { buildServer } from '../mcp/build';
import { STERLING_HEIGHTS } from '../src/city/sterling-heights';
import { noticeFromSplash } from '../src/core/notices';
import { createProvider } from '../src/core/provider';
import { TOOL_SPECS } from '../src/core/tool-specs';

const splash = JSON.parse(readFileSync(new URL('./fixtures/splash-2026-12-16.json', import.meta.url), 'utf8'));
const notice = noticeFromSplash(splash, 'https://www.sterlingheights.gov/', '2026-12-16')!;

async function connected() {
  const fixed = new Date('2026-12-16T19:07:00-05:00');
  const dp = createProvider({
    city: STERLING_HEIGHTS,
    fetch: async () => {
      throw new Error('no network in this test');
    },
    load: async (name) => {
      if (name === 'notices') return { city: 'sterling-heights', checkedAt: '2026-12-17T00:07:00Z', feeds: [], notices: [notice] };
      if (name === 'streets') return ['UTICA'];
      if (name === 'facilities') return { city: 'sterling-heights', retrieved: '', facilities: [], holidayClosures: [] };
      throw new Error(`missing ${name}`);
    },
    now: () => fixed,
  });
  const server = buildServer(dp);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '1.0.0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

describe('MCP server', () => {
  it('lists the seven tools, each annotated read only and idempotent', async () => {
    const client = await connected();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(TOOL_SPECS.map((t) => t.name).sort());
    for (const t of tools) {
      expect(t.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false, idempotentHint: true });
      expect(t.description && t.description.length).toBeGreaterThan(60);
      expect(t.inputSchema.type).toBe('object');
    }
  });

  it('answers facility_status for "tomorrow" from the notices', async () => {
    const client = await connected();
    const res = await client.callTool({ name: 'facility_status', arguments: { facility: 'City Hall', date: 'tomorrow' } });
    const body = JSON.parse((res.content as { text: string }[])[0].text);
    expect(res.isError).toBe(false);
    expect(body.data.date).toBe('2026-12-17');
    expect(body.data.status).toBe('closed');
    expect(body.data.noticeSentences[0]).toContain('closed on Thursday, Dec. 17');
    expect(body.sources[0].title).toBe('Building Closures');
  });

  it('returns city_notices for a date given in words', async () => {
    const client = await connected();
    const res = await client.callTool({ name: 'city_notices', arguments: { date: 'Dec 17' } });
    const body = JSON.parse((res.content as { text: string }[])[0].text);
    expect(body.data.notices.map((n: { title: string }) => n.title)).toEqual(['Building Closures']);
  });

  it('reports a failed lookup as a tool error, not a crash', async () => {
    const client = await connected();
    const res = await client.callTool({ name: 'find_address', arguments: { address: 'nowhere at all' } });
    expect(res.isError).toBe(true);
    expect(JSON.parse((res.content as { text: string }[])[0].text).error).toMatch(/could not find/);
  });
});
