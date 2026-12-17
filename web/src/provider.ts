import { STERLING_HEIGHTS } from '../../src/city/sterling-heights';
import { createProvider, type DataName } from '../../src/core/provider';

declare const __BUILD_ID__: string;

/** Notices and status change every few minutes, so they skip the browser cache; the rest uses the build id. */
const LIVE: DataName[] = ['notices', 'status'];

/**
 * A replay pins the clock and the notices to a past moment, so the page can show what a resident would have
 * been told then. The 16 December replay is the moment askSterling said City Hall would be open on a closure day.
 */
export interface Replay {
  id: string;
  now: string;
  label: string;
  labelAr: string;
}

export const REPLAYS: Replay[] = [
  {
    id: '2026-12-16',
    now: '2026-12-16T19:07:00-05:00',
    label: 'Wednesday, 16 December 2026 at 7:07 PM, five minutes after askSterling said City Hall would be open',
    labelAr: 'الأربعاء 16 ديسمبر 2026 الساعة 7:07 مساءً، بعد خمس دقائق من قول askSterling إن مبنى البلدية سيكون مفتوحًا',
  },
];

export async function loadData(name: DataName, replay?: Replay): Promise<unknown> {
  const replayed = replay && name === 'notices';
  const path = replayed ? `./data/replay/${replay.id}/notices.json` : `./data/${name}.json`;
  const bust = LIVE.includes(name) && !replayed ? `t=${Date.now()}` : `v=${__BUILD_ID__}`;
  const res = await fetch(`${path}?${bust}`);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
}

export function replayFromUrl(): Replay | undefined {
  const id = new URLSearchParams(location.search).get('replay');
  return REPLAYS.find((r) => r.id === id);
}

export function browserProvider(replay?: Replay) {
  const fixed = replay ? new Date(replay.now) : undefined;
  return createProvider({
    city: STERLING_HEIGHTS,
    fetch: (url, init) => fetch(url, init),
    load: (name) => loadData(name, replay),
    now: fixed ? () => fixed : undefined,
  });
}
