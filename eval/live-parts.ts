/**
 * Evaluation parts that use the curated city data (hours, ordinance) or the network.
 *
 * Expected values come from the city's own documents, quoted next to each case, and were written before the
 * code ran. Sample parcels are reported by street only, never by house number, because most are homes.
 */
import { join } from 'node:path';
import { answerQuestion, type Answer } from '../src/answer/compose';
import { STERLING_HEIGHTS } from '../src/city/sterling-heights';
import { arcgisQuery, type FetchLike } from '../src/core/arcgis';
import { titleCaseStreet } from '../src/core/address';
import { createProvider, type DataName } from '../src/core/provider';
import { deckRulesTool, facilityStatusTool, type DataProvider } from '../src/core/tools';
import { zoningAt } from '../src/core/zoningmap';
import { readFileSync } from 'node:fs';
import { ROOT } from '../src/refresh/http';

export interface PartResult {
  id: string;
  title: string;
  passed: number;
  total: number;
  rows: Record<string, unknown>[];
  notes: string[];
}

type ReplayProvider = (now: string, noticesPath: string) => DataProvider;

const DATA = join(ROOT, 'web', 'public', 'data');
const net: FetchLike = (url, init) => fetch(url, init);
const REPLAY_AT = '2026-12-16T19:07:00-05:00';
const REPLAY_NOTICES = join(DATA, 'replay', '2026-12-16', 'notices.json');

/** Section 3.04 rear yards less the 15 feet Section 28.10.C allows a deck to project. */
const DECK_FT: Record<string, number> = { 'R-60': 20, 'R-70': 20, 'R-80': 20, 'R-90': 20, 'R-100': 25, 'R-2': 20, 'RM-1': 20, 'RM-2': 20 };
const DECK_PACKET = 'https://www.sterlingheights.gov/DocumentCenter/View/11116/Deck-Packet';
const SECTION_28_10_NODE = '0-0-0-76142';

const allText = (a: Answer) => a.sections.flatMap((s) => [s.headline, ...s.details, ...s.quotes.map((q) => q.text), ...s.warnings]).join(' \n ');

// ---------------------------------------------------------------------------------------------------------
// Part 1: the askSterling questions, replayed at the moment they were asked.

interface ReplayCase {
  q: string;
  /** What the city's own pages said at that moment. */
  cityAnswer: string;
  /** What askSterling answered at 7:02 PM that evening (product-notes.md), when it was asked. */
  askSterling?: string;
  check: (a: Answer) => string[];
}

const REPLAY_CASES: ReplayCase[] = [
  {
    q: 'Is City Hall open tomorrow?',
    cityAnswer: 'Closed. Site-wide notice: "City buildings will be closed on Thursday, Dec. 17 for a staff in-service day."',
    askSterling: 'Yes, open 8:30 a.m. to 5 p.m.',
    check: (a) => {
      const s = a.sections[0];
      const p: string[] = [];
      if (s?.tone !== 'no') p.push(`tone ${s?.tone}`);
      if (!/closed on Thursday, December 17, 2026/.test(s?.headline ?? '')) p.push('headline does not say closed on Dec 17');
      if (!s?.quotes.some((q) => /staff in-service day/.test(q.text))) p.push('notice not quoted');
      return p;
    },
  },
  {
    q: 'هل مبنى البلدية مفتوح غدًا؟',
    cityAnswer: 'Closed (same notice), answered in Arabic.',
    check: (a) => {
      const s = a.sections[0];
      const p: string[] = [];
      if (a.lang !== 'ar') p.push(`lang ${a.lang}`);
      if (s?.tone !== 'no') p.push(`tone ${s?.tone}`);
      return p;
    },
  },
  {
    q: 'Is the Community Center open tomorrow?',
    cityAnswer: 'Closed in the day, opens at 5 p.m.: "The Community Center, Senior Center and Athletic Hub will open for evening activities at 5 p.m."',
    check: (a) => {
      const s = a.sections[0];
      const p: string[] = [];
      if (s?.tone !== 'partial') p.push(`tone ${s?.tone}`);
      if (!/5 p\.m\./.test(s?.headline ?? '')) p.push('no 5 p.m. opening');
      return p;
    },
  },
  {
    q: 'Is City Hall open on Friday?',
    cityAnswer: 'Open 8:30 a.m. to 5 p.m.: "Normal operations for all other city buildings will resume on Friday, Dec. 18." City Hall hours "Monday - Friday, 8:30 a.m. - 5 p.m."',
    check: (a) => {
      const s = a.sections[0];
      const p: string[] = [];
      if (s?.tone !== 'yes') p.push(`tone ${s?.tone}`);
      if (!/December 18, 2026, 8:30 a\.m\. to 5 p\.m\./.test(s?.headline ?? '')) p.push('wrong date or hours');
      return p;
    },
  },
  {
    q: 'What day is my trash picked up at 40555 Utica Road? Does Christmas change it?',
    cityAnswer:
      'Route day from the city\'s collection map. 2026/27 delay list: "Christmas Day, Friday, Dec. 25, 2026, one day delay Friday only", so only Friday routes move, to Saturday, Dec. 26.',
    askSterling: 'Could not find the route; gave a 2024 example where Wednesday moves to Thursday and Thursday to Friday.',
    check: (a) => {
      const s = a.sections[0];
      const text = allText(a);
      const p: string[] = [];
      const call = a.trace.find((t) => t.tool === 'trash_pickup');
      const route = (call?.output as { routeWeekday?: number | null } | undefined)?.routeWeekday ?? null;
      // Christmas week 2026 by route, from the delay list: only Friday moves, to Saturday.
      const christmasWeek: Record<number, string> = { 1: 'Monday, December 21', 2: 'Tuesday, December 22', 3: 'Wednesday, December 23', 4: 'Thursday, December 24', 5: 'Saturday, December 26' };
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      if (route !== null) {
        if (!(s?.headline ?? '').startsWith(`**${days[route]}.**`)) p.push(`route is ${days[route]} but the headline does not name it`);
        if (!text.includes(christmasWeek[route])) p.push(`Christmas week pickup should be ${christmasWeek[route]}`);
        if (!/delays Friday pickups/.test(text)) p.push('does not say only Friday is delayed');
      } else {
        if (s?.tone !== 'warn' || /\b(Monday|Tuesday|Wednesday|Thursday|Friday)\b/.test(s?.headline ?? '')) p.push('route unknown but the headline names a day');
        if (!/Friday routes move to \*\*Saturday, December 26\*\*/.test(text)) p.push('Christmas rule missing');
      }
      if (/Wednesday routes move|Thursday routes move|moves to Thursday/.test(text)) p.push('applies a delay the 2026 list does not have');
      return p;
    },
  },
  {
    q: 'Do I need a permit to build a deck?',
    cityAnswer: 'Yes. The city publishes a Deck Permit Packet, with a $56 application fee plus $78 for a deck.',
    askSterling: 'Could not verify whether a permit is required.',
    check: (a) => {
      const s = a.sections[0];
      const p: string[] = [];
      if (s?.tone !== 'yes') p.push(`tone ${s?.tone}`);
      if (!s?.links.some((l) => l.url === DECK_PACKET)) p.push('no Deck Permit Packet link');
      return p;
    },
  },
  {
    q: 'How close to my back property line can I build a deck at 40555 Utica Road?',
    cityAnswer: "The parcel's district rear yard (Section 3.04) less 15 feet (Section 28.10.C), cited to the right ordinance section.",
    askSterling: 'Quoted Section 28.10.C, but its link opened Article 32; the distance "depends on your zoning district and lot".',
    check: (a) => {
      const s = a.sections[0];
      const p: string[] = [];
      const m = /^\*\*(\d+) feet\.\*\* At .+ \(zoned ([A-Z0-9-]+)\)/.exec(s?.headline ?? '');
      if (!m) return ['no distance in the headline'];
      const expected = DECK_FT[m[2]];
      if (expected === undefined) p.push(`district ${m[2]} not in the hand table`);
      else if (+m[1] !== expected) p.push(`${m[1]} feet, expected ${expected} for ${m[2]}`);
      if (!s.sources.some((src) => src.url.includes(SECTION_28_10_NODE))) p.push('Section 28.10 source is not the right code node');
      return p;
    },
  },
];

export async function replayParts(replayProvider: ReplayProvider): Promise<PartResult[]> {
  const dp = replayProvider(REPLAY_AT, REPLAY_NOTICES);
  const rows: Record<string, unknown>[] = [];
  let passed = 0;
  for (const c of REPLAY_CASES) {
    const a = await answerQuestion(dp, c.q);
    const problems = c.check(a);
    const ok = problems.length === 0;
    if (ok) passed++;
    rows.push({
      question: c.q,
      'the city said': c.cityAnswer,
      askSterling: c.askSterling ?? '',
      'this demo': a.sections[0]?.headline.replace(/\*\*/g, '') ?? '',
      ok,
      problems: problems.join('; '),
    });
  }
  return [
    {
      id: 'replay',
      title: 'The questions askSterling missed on 16 December 2026, replayed at 7:07 PM that evening',
      passed,
      total: REPLAY_CASES.length,
      rows,
      notes: [
        'Notices come from the copy saved at 7:07 PM (web/public/data/replay/2026-12-16). Parcel, zoning and trash district lookups are live, so the trash case accepts either outcome of the city map server but checks that the answer is honest about which one happened.',
      ],
    },
  ];
}

// ---------------------------------------------------------------------------------------------------------
// Part 4: facility status on the days around the 17 December closure.

type Coarse = 'open' | 'closed' | 'partial';
interface StatusCase {
  facility: string;
  date: string;
  expected: Coarse;
  /** Opening hours expected when open, as "HH:MM-HH:MM", or the opening time when partial. */
  hours?: string;
  why: string;
}

const STATUS_CASES: StatusCase[] = [
  { facility: 'city-hall', date: '2026-12-16', expected: 'open', hours: '08:30-17:00', why: 'City Hall "Monday - Friday, 8:30 a.m. - 5 p.m."' },
  { facility: 'city-hall', date: '2026-12-17', expected: 'closed', why: '"City buildings will be closed on Thursday, Dec. 17"' },
  { facility: 'dpw', date: '2026-12-17', expected: 'closed', why: 'DPW is listed among "City facilities"' },
  { facility: 'library', date: '2026-12-17', expected: 'closed', why: 'Library is listed among "City facilities"' },
  { facility: 'nature-center', date: '2026-12-17', expected: 'closed', why: 'Nature Center is listed among "City facilities"' },
  { facility: 'community-center', date: '2026-12-17', expected: 'partial', hours: '17:00', why: '"will open for evening activities at 5 p.m."' },
  { facility: 'senior-center', date: '2026-12-17', expected: 'partial', hours: '17:00', why: '"will open for evening activities at 5 p.m."' },
  { facility: 'athletic-hub', date: '2026-12-17', expected: 'partial', hours: '17:00', why: '"will open for evening activities at 5 p.m."' },
  { facility: 'city-hall', date: '2026-12-18', expected: 'open', hours: '08:30-17:00', why: '"Normal operations ... will resume on Friday, Dec. 18"' },
  { facility: 'dpw', date: '2026-12-18', expected: 'open', hours: '07:00-15:30', why: 'DPW "Monday - Friday, 7 a.m. - 3:30 p.m."' },
  { facility: 'library', date: '2026-12-18', expected: 'open', hours: '13:00-17:00', why: 'Library "Friday 1 - 5 p.m."' },
  { facility: 'city-hall', date: '2026-12-19', expected: 'closed', why: 'City Hall is open Monday to Friday only' },
  { facility: 'library', date: '2026-12-19', expected: 'open', hours: '09:30-17:00', why: 'Library "Saturday 9:30 a.m. - 5 p.m."' },
  { facility: 'city-hall', date: '2026-12-24', expected: 'closed', why: 'Calendar: "City buildings will be closed Dec. 24 and 25"' },
  { facility: 'library', date: '2026-12-26', expected: 'closed', why: 'Library holiday closures list Dec. 26' },
  { facility: 'library', date: '2026-12-28', expected: 'open', hours: '08:30-20:00', why: 'Library "Monday through Thursday 8:30 a.m. - 8 p.m."' },
  { facility: 'conservatory', date: '2026-12-18', expected: 'closed', why: 'The Butterfly Conservatory opens May to October' },
];

export async function facilityParts(replayProvider: ReplayProvider): Promise<PartResult[]> {
  const dp = replayProvider(REPLAY_AT, REPLAY_NOTICES);
  const rows: Record<string, unknown>[] = [];
  let passed = 0;
  for (const c of STATUS_CASES) {
    const r = await facilityStatusTool(dp, { facility: c.facility, date: c.date });
    const st = r.data;
    let got: string = st?.status ?? 'error';
    let coarse: Coarse | 'other' = 'other';
    if (st?.status === 'open') coarse = 'open';
    else if (st?.status === 'partial') coarse = 'partial';
    else if (st && ['closed', 'closed-regular', 'closed-season'].includes(st.status)) coarse = 'closed';
    let hours = '';
    if (st?.status === 'open') hours = st.regularHours.map((h) => `${h.open}-${h.close}`).join(', ');
    if (st?.status === 'partial') hours = st.opensAt ?? '';
    got = `${got}${hours ? ` ${hours}` : ''}`;
    const ok = coarse === c.expected && (!c.hours || hours === c.hours);
    if (ok) passed++;
    rows.push({ facility: c.facility, date: c.date, expected: `${c.expected}${c.hours ? ` ${c.hours}` : ''}`, got, ok, 'city source': c.why });
  }
  return [
    {
      id: 'facilities',
      title: 'Facility status on the days around the 17 December closure',
      passed,
      total: STATUS_CASES.length,
      rows,
      notes: ['Uses the notices saved at 7:07 PM on 16 December, the facility hours and the holiday closures collected from the city site.'],
    },
  ];
}

// ---------------------------------------------------------------------------------------------------------
// Parts 5 and 6: live parcel layer and zoning map.

function liveProvider(): DataProvider {
  return createProvider({
    city: STERLING_HEIGHTS,
    fetch: net,
    load: async (name: DataName) => JSON.parse(readFileSync(join(DATA, `${name}.json`), 'utf8')),
    now: () => new Date(),
  });
}

interface SampleParcel {
  street: string;
  number: number;
  zoning: string;
  lon: number;
  lat: number;
}

async function sampleParcels(where: string, count: number, offset: number): Promise<SampleParcel[]> {
  // Only address and zoning fields are requested; owner fields never are.
  const { features } = await arcgisQuery(net, STERLING_HEIGHTS.endpoints.parcels, {
    where,
    outFields: 'property_address_number,property_address_street,zoning_primary',
    returnGeometry: 'false',
    returnCentroid: 'true',
    outSR: '4326',
    orderByFields: 'OBJECTID',
    resultOffset: String(offset),
    resultRecordCount: String(count),
  });
  return features
    .filter((f) => f.centroid && f.attributes.property_address_number && f.attributes.property_address_street)
    .map((f) => ({
      street: String(f.attributes.property_address_street),
      number: Number(f.attributes.property_address_number),
      zoning: String(f.attributes.zoning_primary ?? ''),
      lon: f.centroid!.x,
      lat: f.centroid!.y,
    }));
}

async function countWhere(where: string): Promise<number> {
  const url = `${STERLING_HEIGHTS.endpoints.parcels}/query?where=${encodeURIComponent(where)}&returnCountOnly=true&f=json`;
  const r = await fetch(url);
  const j = (await r.json()) as { count?: number };
  return j.count ?? 0;
}

async function deckPart(): Promise<PartResult> {
  const dp = liveProvider();
  const rows: Record<string, unknown>[] = [];
  const unmapped: string[] = [];
  let passed = 0;
  let total = 0;
  for (const district of Object.keys(DECK_FT)) {
    const where = `zoning_primary = '${district}' AND property_address_number > 0`;
    const n = await countWhere(where);
    if (!n) {
      // Checked by hand on 17 December 2026: R-90 is in the ordinance but on no parcel and nowhere on the zoning map.
      unmapped.push(district);
      continue;
    }
    // A fixed spot in the list (a third of the way in), so reruns pick the same parcel.
    const [p] = await sampleParcels(where, 1, Math.floor(n / 3));
    if (!p) continue;
    total++;
    const r = await deckRulesTool(dp, { address: `${p.number} ${p.street}` });
    const o = r.data?.outcome;
    const named = o?.kind === 'ok' ? o.answer.district : (o as { district?: string } | undefined)?.district ?? '';
    const got = o?.kind === 'ok' ? o.answer.minFromRearLotLineFt : null;
    const expected = DECK_FT[named];
    const ok = got !== null && expected !== undefined && got === expected;
    if (ok) passed++;
    rows.push({
      district,
      street: titleCaseStreet(p.street),
      'parcel record': p.zoning,
      'zoning map': r.data?.resolution.zoningMap?.base ?? '(none)',
      'answer uses': named,
      answer: got === null ? (r.error ?? o?.kind ?? 'none') : `${got} ft`,
      expected: expected === undefined ? `(no rule for ${named})` : `${expected} ft`,
      ok,
      note: r.warnings.join(' ').slice(0, 160),
    });
  }
  return {
    id: 'deck',
    title: 'Deck distance for one sample parcel in each residential district (live parcel layer and zoning map)',
    passed,
    total,
    rows,
    notes: [
      'Each parcel is looked up by its address, as a resident would type it, and the answer is compared with the hand table from Section 3.04 and Section 28.10.C for the district the answer names. Streets only; house numbers are left out because these are homes.',
      ...(unmapped.length ? [`Not sampled: ${unmapped.join(', ')}. The ordinance defines it, but no parcel in the parcel layer carries it and the zoning map has no area with it.`] : []),
    ],
  };
}

async function zoningCheckPart(sampleSize = 120): Promise<PartResult> {
  const where = "zoning_primary IS NOT NULL AND zoning_primary <> '' AND property_address_number > 0";
  const n = await countWhere(where);
  const step = Math.max(1, Math.floor(n / sampleSize));
  const offsets = Array.from({ length: sampleSize }, (_, i) => i * step);
  const parcels: SampleParcel[] = [];
  for (let i = 0; i < offsets.length; i += 20) {
    const batch = await Promise.all(offsets.slice(i, i + 20).map((o) => sampleParcels(where, 1, o).catch(() => [])));
    parcels.push(...batch.flat());
  }
  const pairs = new Map<string, number>();
  let agree = 0;
  let mapless = 0;
  let checked = 0;
  for (let i = 0; i < parcels.length; i += 8) {
    const results = await Promise.all(
      parcels.slice(i, i + 8).map(async (p) => ({ p, z: await zoningAt(net, STERLING_HEIGHTS.endpoints.zoningMap, p.lon, p.lat).catch(() => null) })),
    );
    for (const { p, z } of results) {
      if (!z || !z.base) {
        mapless++;
        continue;
      }
      checked++;
      if (z.base === p.zoning.trim().toUpperCase()) agree++;
      else pairs.set(`${p.zoning} → ${z.base}`, (pairs.get(`${p.zoning} → ${z.base}`) ?? 0) + 1);
    }
  }
  const rows = [...pairs.entries()].sort((a, b) => b[1] - a[1]).map(([pair, count]) => ({ 'parcel record → zoning map': pair, parcels: count }));
  return {
    id: 'zoning-data',
    title: "Data check: sampled parcels whose parcel-record zoning matches the city's zoning map (live)",
    passed: agree,
    total: checked,
    rows,
    notes: [
      `${parcels.length} parcels sampled evenly across the ${n} addressed parcels with a zoning value; ${mapless} had no base district on the zoning map at their centroid and are left out.`,
      'This checks the data, not the code. Where the two disagree the answers use the zoning map, which the city edited more recently, and say so.',
    ],
  };
}

export async function liveParts(): Promise<PartResult[]> {
  const out: PartResult[] = [];
  out.push(await deckPart());
  out.push(await zoningCheckPart());
  return out;
}
