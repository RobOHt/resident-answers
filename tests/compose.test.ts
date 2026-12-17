import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answerQuestion } from '../src/answer/compose';
import { STERLING_HEIGHTS } from '../src/city/sterling-heights';
import { noticeFromSplash } from '../src/core/notices';
import { createProvider, type DataName } from '../src/core/provider';
import type { FacilitiesFile, NoticesFile, OrdinanceFile, PermitsFile, RefuseFile, TrashDistrictsFile } from '../src/core/types';
import { parseRefusePage } from '../src/refresh/fetch-refuse';

// Test fixtures. Hours and zoning numbers here exercise the logic and are not the city's real values;
// the real values live in web/public/data and are checked by the evaluation.
const splash = JSON.parse(readFileSync(new URL('./fixtures/splash-2026-12-16.json', import.meta.url), 'utf8'));
const notice = noticeFromSplash(splash, 'https://www.sterlingheights.gov/', '2026-12-16')!;
const notices: NoticesFile = { city: 'sterling-heights', checkedAt: '2026-12-17T00:07:00Z', feeds: [], notices: [notice] };
const refuseHtml = readFileSync(new URL('./fixtures/refuse-collection-2026-12-16.html', import.meta.url), 'utf8');
const parsed = parseRefusePage(refuseHtml, '2026-12-16');
const refuse: RefuseFile = { city: 'sterling-heights', checkedAt: '2026-12-16T20:00:00Z', url: STERLING_HEIGHTS.endpoints.refusePage, ok: true, delays: parsed.delays, rules: [] };
const weekdays = [1, 2, 3, 4, 5];
const facilities: FacilitiesFile = {
  city: 'sterling-heights',
  retrieved: '2026-12-16',
  facilities: [
    { id: 'city-hall', name: 'City Hall', nameAr: 'مبنى البلدية', aliases: [], aliasesAr: [], hours: [{ days: weekdays, open: '08:30', close: '17:00' }] },
    { id: 'community-center', name: 'Community Center', nameAr: 'المركز المجتمعي', aliases: [], aliasesAr: [], hours: [{ days: weekdays, open: '08:00', close: '21:00' }] },
  ],
  holidayClosures: [],
};
const square = (x0: number, y0: number, x1: number, y1: number) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
const districts: TrashDistrictsFile = {
  city: 'sterling-heights',
  snapshotAt: '2026-12-16T15:30:00Z',
  url: 'x',
  dayField: 'DAY',
  featureCount: 1,
  geojson: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { DAY: 'Wednesday' }, geometry: { type: 'Polygon', coordinates: square(-84, 42, -82, 43) } }] },
};
const ordinance: OrdinanceFile = {
  city: 'sterling-heights',
  retrieved: '2026-12-16',
  districts: { 'R-60': { code: 'R-60', rearYardFt: 35, footnotes: [], source: { kind: 'ordinance', title: 'Schedule of Regulations', url: 'https://example/schedule' } } },
  deck: { maxRearProjectionFt: 15, conditions: ['The deck does not encroach into any easement.'], source: { kind: 'ordinance', title: 'Section 28.10', url: 'https://example/28.10' } },
  notes: [],
};
const permits: PermitsFile = {
  city: 'sterling-heights',
  checkedAt: '2026-12-16T20:00:00Z',
  url: 'x',
  rules: [{ project: 'deck', required: 'yes', summary: 'Decks need a building permit.', documents: [{ title: 'Deck Permit Packet', url: 'https://example/deck' }], sources: [] }],
};
const files: Partial<Record<DataName, unknown>> = {
  notices,
  refuse,
  facilities,
  'trash-districts': districts,
  ordinance,
  permits,
  streets: ['UTICA', 'FORTNER'],
};
const parcelFetch = async (url: string) =>
  url.includes('Zoning_New')
    ? { ok: true, status: 200, text: async () => '', json: async () => ({ features: [{ attributes: { narrative: 'R-Residential' } }, { attributes: { narrative: 'R-60' } }] }) }
    : ({
  ok: true,
  status: 200,
  text: async () => '',
  json: async () => ({
    features: [
      { attributes: { parcel_id: '10-10-15-281-005', address: '40555 Utica Road', zoning_primary: 'R-60', parc_use_d: 'GOVERNMENTAL' }, centroid: { x: -83.03, y: 42.58 } },
    ],
  }),
      });

function provider(nowIso: string) {
  const fixed = new Date(nowIso);
  return createProvider({
    city: STERLING_HEIGHTS,
    fetch: parcelFetch,
    load: async (name) => {
      if (!(name in files)) throw new Error(`missing ${name}`);
      return files[name];
    },
    now: () => fixed,
  });
}

const WEDNESDAY_EVENING = '2026-12-16T19:07:00-05:00';

describe('answers for the questions askSterling missed on 16 December 2026', () => {
  it('says City Hall is closed tomorrow and quotes the notice', async () => {
    const a = await answerQuestion(provider(WEDNESDAY_EVENING), 'Is City Hall open tomorrow?');
    expect(a.sections).toHaveLength(1);
    expect(a.sections[0].tone).toBe('no');
    expect(a.sections[0].headline).toBe('**No.** City Hall is closed on Thursday, December 17, 2026.');
    expect(a.sections[0].quotes[0].text).toBe('City buildings will be closed on Thursday, Dec. 17 for a staff in-service day.');
    expect(a.sections[0].details[0]).toBe('It opens again on Friday, December 18 at 8:30 a.m.');
    expect(a.trace.map((t) => t.tool)).toEqual(['facility_status']);
  });

  it('says the Community Center opens at 5 p.m. that day', async () => {
    const a = await answerQuestion(provider(WEDNESDAY_EVENING), 'Is the Community Center open on Thursday?');
    expect(a.sections[0].tone).toBe('partial');
    expect(a.sections[0].headline).toContain('opens at 5 p.m.');
    expect(a.sections[0].headline).toContain('The Community Center');
  });

  it('answers in Arabic when asked in Arabic', async () => {
    const a = await answerQuestion(provider(WEDNESDAY_EVENING), 'هل مبنى البلدية مفتوح غدًا؟');
    expect(a.lang).toBe('ar');
    expect(a.sections[0].headline.startsWith('**لا.** مبنى البلدية مغلق')).toBe(true);
  });

  it('says City Hall is open on Friday with its hours', async () => {
    const a = await answerQuestion(provider(WEDNESDAY_EVENING), 'Is City Hall open on Friday?');
    expect(a.sections[0].tone).toBe('yes');
    expect(a.sections[0].headline).toBe('**Yes.** City Hall is open on Friday, December 18, 2026, 8:30 a.m. to 5 p.m.');
  });

  it('never says open when the notices could not be read', async () => {
    const dp = provider(WEDNESDAY_EVENING);
    const broken = { ...dp, notices: async () => null };
    const a = await answerQuestion(broken, 'Is City Hall open on Friday?');
    expect(a.sections[0].tone).toBe('warn');
    expect(a.sections[0].headline).toMatch(/can't confirm/);
  });

  it('keeps a Wednesday route on Wednesday in Christmas week 2026', async () => {
    const a = await answerQuestion(provider(WEDNESDAY_EVENING), 'What day is my trash picked up at 40555 Utica Road? Does Christmas change it?');
    const s = a.sections[0];
    expect(s.headline).toBe('**Wednesday.** Trash at 40555 Utica Road is picked up on Wednesdays.');
    expect(s.details.join(' ')).toContain('delays Friday pickups by one day this year');
    expect(s.details.join(' ')).toContain('it stays on **Wednesday, December 23**');
  });

  it('says so when the collection map is down, and still gives the holiday rule', async () => {
    const dp = provider(WEDNESDAY_EVENING);
    const down = {
      ...dp,
      trashDistricts: async () => null,
      fetch: async (url: string) => (url.includes('Trash_Collection') ? { ok: false, status: 500, text: async () => 'error', json: async () => ({}) } : parcelFetch(url)),
    };
    const a = await answerQuestion(down, 'What day is my trash picked up at 40555 Utica Road? Does Christmas change it?');
    const s = a.sections[0];
    expect(s.tone).toBe('warn');
    expect(s.headline).toContain("collection map is not answering right now");
    expect(s.headline).not.toMatch(/Wednesday|Monday|Tuesday|Thursday|Friday/);
    expect(s.details.join(' ')).toContain('Friday routes move to **Saturday, December 26**');
    expect(s.links.some((l) => l.url === STERLING_HEIGHTS.endpoints.trashLookupApp)).toBe(true);
  });

  it("gives the next pickup when this week's has already passed", async () => {
    const a = await answerQuestion(provider('2026-12-17T09:00:00-05:00'), 'When is trash pickup at 40555 Utica Road this week?');
    const text = a.sections[0].details.join(' ');
    expect(text).toContain("This week's pickup was on **Wednesday, December 16**, which has passed.");
    expect(text).toContain('Next pickup: **Wednesday, December 23**.');
  });

  it('asks for an address when the question needs one', async () => {
    const a = await answerQuestion(provider(WEDNESDAY_EVENING), 'What day is my trash picked up?');
    expect(a.needsAddress).toBe(true);
    expect(a.sections[0].intent).toBe('needs-address');
  });

  it('uses the address box when the question has no address', async () => {
    const a = await answerQuestion(provider(WEDNESDAY_EVENING), 'What day is my trash picked up?', { address: '40555 Utica Road' });
    expect(a.needsAddress).toBe(false);
    expect(a.sections[0].headline).toContain('Wednesday');
  });

  it('computes the deck distance from the district and links the permit packet', async () => {
    const a = await answerQuestion(provider(WEDNESDAY_EVENING), 'How close to my back property line can I build a deck at 40555 Utica Road?');
    const s = a.sections[0];
    expect(s.headline).toBe('**20 feet.** At 40555 Utica Road (zoned R-60), a deck can come within 20 feet of the rear lot line.');
    expect(s.links).toEqual([{ title: 'Deck Permit Packet', url: 'https://example/deck' }]);
  });

  it('answers a combined deck question with both the permit and the distance', async () => {
    const a = await answerQuestion(provider(WEDNESDAY_EVENING), 'Do I need a permit to build a deck at 40555 Utica Road, and how close to the property line can it be?');
    expect(a.parsed.intents).toEqual(['permit', 'deck_setback']);
    expect(a.sections.map((s) => s.intent)).toEqual(['permit', 'deck_setback']);
  });

  it('says plainly what it does not answer', async () => {
    const a = await answerQuestion(provider(WEDNESDAY_EVENING), 'What is the weather tomorrow?');
    expect(a.sections[0].intent).toBe('unsupported');
  });
});

describe('Arabic numbers', () => {
  it('agrees feet with the number', async () => {
    const { feetAr } = await import('../src/answer/compose');
    expect(feetAr(5)).toBe('5 أقدام');
    expect(feetAr(10)).toBe('10 أقدام');
    expect(feetAr(15)).toBe('15 قدمًا');
    expect(feetAr(20)).toBe('20 قدمًا');
    expect(feetAr(35)).toBe('35 قدمًا');
  });
});
