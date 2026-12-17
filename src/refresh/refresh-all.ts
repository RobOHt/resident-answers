/**
 * Refreshes every data file the demo reads and records what worked in status.json.
 * Run every 15 minutes (notices) and nightly (the rest): `npm run refresh` or `npm run refresh -- notices`.
 * Exits with code 0 even when a source fails, because a failed source keeps its last good copy
 * and the failure is shown on the page.
 */
import { STERLING_HEIGHTS } from '../city/sterling-heights';
import type { NoticesFile, RefuseFile, TrashDistrictsFile } from '../core/types';
import { fetchNotices } from './fetch-notices';
import { fetchRefuse } from './fetch-refuse';
import { fetchStreets, fetchTrashDistricts } from './fetch-gis';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR, readData, ROOT, writeData } from './http';

const EVENT_CACHE = join(ROOT, '.cache', 'calendar-events.json');

interface SourceStatus {
  name: string;
  ok: boolean;
  lastAttempt: string;
  lastSuccess: string | null;
  error?: string;
  changed?: boolean;
}

type Job = 'notices' | 'refuse' | 'trash' | 'streets';

async function main() {
  const city = STERLING_HEIGHTS;
  const now = new Date();
  const args = process.argv.slice(2);
  const jobs: Job[] = args.length ? (args as Job[]) : ['notices', 'refuse', 'trash', 'streets'];
  const status = readData<{ sources: Record<string, SourceStatus> }>('status.json') ?? { sources: {} };
  let anyChange = false;

  const record = (key: string, name: string, ok: boolean, error?: string, changed?: boolean) => {
    const prev = status.sources[key];
    status.sources[key] = {
      name,
      ok,
      lastAttempt: now.toISOString(),
      lastSuccess: ok ? now.toISOString() : prev?.lastSuccess ?? null,
      ...(error ? { error } : {}),
      ...(changed !== undefined ? { changed } : {}),
    };
    if (changed) anyChange = true;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${error ? `: ${error}` : ''}${changed ? ' (changed)' : ''}`);
  };

  if (jobs.includes('notices')) {
    try {
      const cache = existsSync(EVENT_CACHE) ? JSON.parse(readFileSync(EVENT_CACHE, 'utf8')) : {};
      const n: NoticesFile = await fetchNotices(city, now, cache);
      mkdirSync(join(ROOT, '.cache'), { recursive: true });
      writeFileSync(EVENT_CACHE, JSON.stringify(cache, null, 1));
      const changed = writeData('notices.json', n, ['checkedAt']);
      const failed = n.feeds.filter((f) => !f.ok);
      record('notices', 'City notices', failed.length === 0, failed.map((f) => `${f.name}: ${f.error}`).join('; ') || undefined, changed);
    } catch (e) {
      record('notices', 'City notices', false, (e as Error).message);
    }
  }

  if (jobs.includes('refuse')) {
    try {
      const prev = readData<RefuseFile>('refuse.json');
      const r = await fetchRefuse(city, now, prev);
      const changed = r.ok ? writeData('refuse.json', r, ['checkedAt']) : false;
      record('refuse', 'Refuse holiday delays', r.ok, r.ok ? undefined : 'Kept the last good copy', changed);
    } catch (e) {
      record('refuse', 'Refuse holiday delays', false, (e as Error).message);
    }
  }

  if (jobs.includes('trash')) {
    try {
      const t: TrashDistrictsFile = await fetchTrashDistricts(city, now);
      const changed = writeData('trash-districts.json', t, ['snapshotAt']);
      record('trash', 'Refuse collection districts', true, undefined, changed);
    } catch (e) {
      const kept = existsSync(join(DATA_DIR, 'trash-districts.json')) ? 'kept the last good copy' : 'no copy yet, so trash answers say the map is down';
      record('trash', 'Refuse collection districts', false, `${(e as Error).message} (${kept})`);
    }
  }

  if (jobs.includes('streets')) {
    try {
      const s = await fetchStreets(city);
      const changed = writeData('streets.json', s);
      record('streets', 'Street names', true, undefined, changed);
    } catch (e) {
      record('streets', 'Street names', false, (e as Error).message);
    }
  }

  writeData('status.json', { city: city.id, updatedAt: now.toISOString(), sources: status.sources }, ['updatedAt', 'lastAttempt', 'lastSuccess', 'changed']);
  console.log(anyChange ? 'CHANGED' : 'UNCHANGED');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
