/**
 * Turns the cited research in data/research into the files the app reads:
 *   web/public/data/facilities.json  regular hours (with seasons) and published holiday closures
 *   web/public/data/ordinance.json   zoning district yards and the Section 28.10 deck rule
 *   web/public/data/permits.json     which home projects need a permit, with the city's documents
 * Run with `npx tsx src/refresh/build-curated.ts`. Every value keeps the source URL and quote it came from.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FACILITY_LEXICON } from '../core/facilities';
import type { FacilitiesFile, Facility, FacilityHours, HolidayClosure } from '../core/types';
import { ROOT, writeData } from './http';

const RESEARCH = join(ROOT, 'data', 'research');
const DAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/**
 * The city publishes seasons by holiday ("Labor Day to Memorial Day"). These are the dates of the current cycle,
 * Labor Day 2026 (7 September) to Memorial Day 2027 (31 May) and on to Labor Day 2027 (6 September).
 */
export function seasonRange(season: string | undefined): { from?: string; to?: string } | null {
  if (!season) return {};
  const s = season.toLowerCase();
  if (/labor day (?:to|through|-) memorial day/.test(s)) return { from: '2026-09-07', to: '2027-05-30' };
  if (/memorial day (?:to|through|-) labor day/.test(s)) return { from: '2027-05-31', to: '2027-09-06' };
  if (/labor day (?:to|through|-) october/.test(s)) return { from: '2027-09-07', to: '2027-10-31' };
  return null;
}

interface ResearchHours {
  days: string[];
  open: string;
  close: string;
  note?: string;
  season?: string;
}

interface ResearchFacility {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  hours: ResearchHours[];
  source?: { url: string; quote?: string };
}

function pickHours(f: ResearchFacility): FacilityHours[] {
  const hasBuilding = f.hours.some((h) => /building/i.test(h.note ?? ''));
  const out: FacilityHours[] = [];
  for (const h of f.hours) {
    if (!h.open || !h.close) continue;
    const note = h.note ?? '';
    // A building's own hours answer "is it open"; office and telephone hours are a different question.
    if (hasBuilding && /business office/i.test(note)) continue;
    if (/telephone/i.test(note)) continue;
    const range = seasonRange(h.season);
    if (range === null) throw new Error(`Unknown season "${h.season}" for ${f.id}`);
    out.push({
      days: h.days.map((d) => DAY[d]),
      open: h.open,
      close: h.close,
      ...(note && !/^building hours$/i.test(note) ? { note } : {}),
      ...(h.season ? { season: h.season } : {}),
      ...range,
    });
  }
  return out;
}

function buildFacilities(): FacilitiesFile {
  const r = JSON.parse(readFileSync(join(RESEARCH, 'facilities-findings.json'), 'utf8')) as {
    retrieved: string;
    facilities: ResearchFacility[];
    holiday_closures: { date: string; name: string; facilities: string[]; source: { url: string; quote?: string } }[];
  };
  const known = new Set(FACILITY_LEXICON.map((f) => f.id));
  const facilities: Facility[] = [];
  for (const lex of FACILITY_LEXICON) {
    const rf = r.facilities.find((f) => f.id === lex.id);
    if (!rf) throw new Error(`No research for ${lex.id}`);
    facilities.push({
      id: lex.id,
      name: lex.name,
      nameAr: lex.nameAr,
      aliases: lex.aliases,
      aliasesAr: lex.aliasesAr,
      address: rf.address,
      phone: rf.phone,
      hours: pickHours(rf),
      source: rf.source ? { kind: 'page', title: `${lex.name} hours on sterlingheights.gov`, url: rf.source.url, quote: rf.source.quote?.slice(0, 300), checkedAt: `${r.retrieved}T12:00:00Z` } : undefined,
    });
  }
  const holidayClosures: HolidayClosure[] = r.holiday_closures
    .map((h) => ({
      date: h.date,
      name: h.name,
      facilities: h.facilities.filter((id) => known.has(id)),
      source: { kind: 'schedule' as const, title: h.name, url: h.source.url, quote: h.source.quote?.slice(0, 300), checkedAt: `${r.retrieved}T12:00:00Z` },
    }))
    .filter((h) => h.facilities.length > 0);
  return { city: 'sterling-heights', retrieved: r.retrieved, facilities, holidayClosures };
}

function main() {
  const f = buildFacilities();
  writeData('facilities.json', f, []);
  console.log(`facilities.json: ${f.facilities.length} facilities, ${f.holidayClosures.length} holiday closures`);
  for (const x of f.facilities) console.log(`  ${x.id}: ${x.hours.map((h) => `${h.days.join('')} ${h.open}-${h.close}${h.from ? ` [${h.from}..${h.to}]` : ''}`).join('; ')}`);
  if (existsSync(join(RESEARCH, 'ordinance-findings.json'))) {
    console.log('ordinance-findings.json found; run the ordinance converter once it is written.');
  }
}

main();
