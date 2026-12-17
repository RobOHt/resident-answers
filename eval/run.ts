/**
 * Evaluation. Every expected answer here was written by hand from the city's own documents before the code
 * produced its answer, and is never edited to match the code.
 *
 *   npm run eval            all parts, writing docs/eval/report.md and docs/eval/results.json
 *   npm run eval -- offline only the parts that need no network
 *
 * Parts:
 *   1. The questions askSterling missed on 16 December 2026, replayed at that moment.
 *   2. Question understanding, English and Arabic (eval/understanding.json).
 *   3. Pickup dates for every route in every holiday week of the city's 2026/27 delay list.
 *   4. Facility status on the days around the 17 December closure.
 *   5. Deck distance for sample parcels in each residential district (live parcel layer).
 *   6. Data check: the parcel layer's zoning field against the city's zoning map (live).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { answerQuestion } from '../src/answer/compose';
import { STERLING_HEIGHTS } from '../src/city/sterling-heights';
import { StreetIndex } from '../src/core/address';
import { createProvider, type DataName } from '../src/core/provider';
import { pickupInWeek } from '../src/core/refuse';
import { mondayOf } from '../src/core/time';
import type { RefuseFile } from '../src/core/types';
import { parseQuestion } from '../src/nlu/parse';
import { ROOT } from '../src/refresh/http';
import { scoreBlind } from './blind';

const DATA = join(ROOT, 'web', 'public', 'data');
const OUT = join(ROOT, 'docs', 'eval');
const offline = process.argv.includes('offline');

const read = <T>(p: string): T => JSON.parse(readFileSync(p, 'utf8')) as T;

interface PartResult {
  id: string;
  title: string;
  passed: number;
  total: number;
  rows: Record<string, unknown>[];
  notes: string[];
}

function replayProvider(now: string, noticesPath: string) {
  const fixed = new Date(now);
  return createProvider({
    city: STERLING_HEIGHTS,
    fetch: (url, init) => fetch(url, init),
    load: async (name: DataName) => read(name === 'notices' ? noticesPath : join(DATA, `${name}.json`)),
    now: () => fixed,
  });
}

// ---------------------------------------------------------------------------------------------------------
// Part 2: understanding.

function partUnderstanding(): PartResult {
  const spec = read<{ today: string; cases: { q: string; intents: string[]; date?: string; facilities?: string[]; address?: string; project?: string }[] }>(
    join(ROOT, 'eval', 'understanding.json'),
  );
  const streets = new StreetIndex(read<string[]>(join(DATA, 'streets.json')));
  const rows: Record<string, unknown>[] = [];
  let passed = 0;
  for (const c of spec.cases) {
    const p = parseQuestion(c.q, spec.today, streets);
    const problems: string[] = [];
    if (JSON.stringify([...p.intents].sort()) !== JSON.stringify([...c.intents].sort())) problems.push(`intents ${JSON.stringify(p.intents)}`);
    if (c.date && p.dates[0]?.date !== c.date) problems.push(`date ${p.dates[0]?.date ?? 'none'}`);
    if (c.facilities && JSON.stringify([...p.facilities].sort()) !== JSON.stringify([...c.facilities].sort())) problems.push(`facilities ${JSON.stringify(p.facilities)}`);
    const addr = p.address ? `${p.address.number} ${p.address.street}` : undefined;
    if (c.address && addr !== c.address) problems.push(`address ${addr ?? 'none'}`);
    if (!c.address && addr && c.intents.some((i) => ['trash_pickup', 'deck_setback', 'zoning'].includes(i))) problems.push(`unexpected address ${addr}`);
    if (c.project && p.project !== c.project) problems.push(`project ${p.project ?? 'none'}`);
    const ok = problems.length === 0;
    if (ok) passed++;
    rows.push({ question: c.q, lang: p.lang, ok, problems: problems.join('; ') });
  }
  return { id: 'understanding', title: 'Question understanding, English and Arabic', passed, total: spec.cases.length, rows, notes: [] };
}

// ---------------------------------------------------------------------------------------------------------
// Part 3: pickup dates across holiday weeks.

const HAND_EXPECTED: { holiday: string; monday: string; expected: Record<number, string> }[] = [
  // Thanksgiving Day, Thursday Nov. 26, 2026: "one day delay Thursday & Friday only".
  { holiday: 'Thanksgiving Day 2026', monday: '2026-11-23', expected: { 1: '2026-11-23', 2: '2026-11-24', 3: '2026-11-25', 4: '2026-11-27', 5: '2026-11-28' } },
  // Christmas Day, Friday Dec. 25, 2026: "one day delay Friday only".
  { holiday: 'Christmas Day 2026', monday: '2026-12-21', expected: { 1: '2026-12-21', 2: '2026-12-22', 3: '2026-12-23', 4: '2026-12-24', 5: '2026-12-26' } },
  // New Year's Day, Friday Jan. 1, 2027: "one day delay Friday only".
  { holiday: "New Year's Day 2027", monday: '2026-12-28', expected: { 1: '2026-12-28', 2: '2026-12-29', 3: '2026-12-30', 4: '2026-12-31', 5: '2027-01-02' } },
  // Memorial Day, Monday May 31, 2027: "one day delay all week".
  { holiday: 'Memorial Day 2027', monday: '2027-05-31', expected: { 1: '2027-06-01', 2: '2027-06-02', 3: '2027-06-03', 4: '2027-06-04', 5: '2027-06-05' } },
  // Labor Day, Monday Sept. 6, 2027: "one day delay all week".
  { holiday: 'Labor Day 2027', monday: '2027-09-06', expected: { 1: '2027-09-07', 2: '2027-09-08', 3: '2027-09-09', 4: '2027-09-10', 5: '2027-09-11' } },
  // An ordinary week, no delay.
  { holiday: 'Ordinary week (no holiday)', monday: '2026-12-14', expected: { 1: '2026-12-14', 2: '2026-12-15', 3: '2026-12-16', 4: '2026-12-17', 5: '2026-12-18' } },
];

function partHolidays(): PartResult {
  const refuse = read<RefuseFile>(join(DATA, 'refuse.json'));
  const rows: Record<string, unknown>[] = [];
  let passed = 0;
  let total = 0;
  const names = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  for (const w of HAND_EXPECTED) {
    for (const [route, expected] of Object.entries(w.expected)) {
      const got = pickupInWeek(+route, mondayOf(w.monday), refuse.delays).date;
      total++;
      const ok = got === expected;
      if (ok) passed++;
      rows.push({ week: w.holiday, route: names[+route], expected, got, ok });
    }
  }
  return {
    id: 'holidays',
    title: "Pickup dates for every route in every holiday week of the city's 2026/27 delay list",
    passed,
    total,
    rows,
    notes: [`Delay list read from ${refuse.url} on ${refuse.checkedAt.slice(0, 10)}.`],
  };
}

// ---------------------------------------------------------------------------------------------------------

function table(rows: Record<string, unknown>[], cols: string[]): string {
  const esc = (v: unknown) => String(v ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  return [`| ${cols.join(' | ')} |`, `| ${cols.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${cols.map((c) => esc(c === 'ok' ? (r[c] ? 'pass' : '**fail**') : r[c])).join(' | ')} |`)].join('\n');
}

/**
 * The two blind sets were written by fresh agents that never saw the parser. The first run on each is the
 * honest measure; the parser was then improved with general rules and rerun, so later runs are not blind.
 */
function blindSection(): string[] {
  const saved = (tag: string) => {
    const d = read<{ passed: number; total: number; rows: { lang: string; ok: boolean }[] }>(join(OUT, `blind-${tag}.json`));
    const by = (l: string) => `${d.rows.filter((r) => r.lang === l && r.ok).length}/${d.rows.filter((r) => r.lang === l).length}`;
    return `${d.passed}/${d.total} (English ${by('en')}, Arabic ${by('ar')})`;
  };
  const now = (file: string) => {
    const rows = scoreBlind(join(ROOT, 'eval', file));
    const by = (l: string) => `${rows.filter((r) => r.lang === l && r.ok).length}/${rows.filter((r) => r.lang === l).length}`;
    return `${rows.filter((r) => r.ok).length}/${rows.length} (English ${by('en')}, Arabic ${by('ar')})`;
  };
  return [
    '## Blind question sets',
    '',
    'Two sets of resident questions, in English and Arabic, were written by separate agents that never saw the parser, with the intents and dates a correct reading must find. The first run on each set is the honest measure. After each first run the misses were fixed with general rules (a word list, a date form), never by matching a test question, and the sets were rerun, so the later numbers show only that nothing regressed.',
    '',
    '| Set | First run, before any fix | Now |',
    '| --- | --- | --- |',
    `| Set 1, 80 questions (eval/understanding-blind.json) | ${saved('v1')} | ${now('understanding-blind.json')} |`,
    `| Set 2, 60 questions (eval/understanding-blind-2.json) | ${saved('set2-first')} | ${now('understanding-blind-2.json')} |`,
    '',
    'Each run is saved in docs/eval/blind-*.json with every miss.',
    '',
  ];
}

async function main() {
  const parts: PartResult[] = [];
  const extra = await import('./live-parts').catch(() => null);
  if (extra && !offline) parts.push(...(await extra.replayParts(replayProvider)));
  parts.push(partUnderstanding());
  parts.push(partHolidays());
  if (extra) parts.push(...(await extra.facilityParts(replayProvider)));
  if (extra && !offline) parts.push(...(await extra.liveParts()));

  mkdirSync(OUT, { recursive: true });
  const stamp = new Date().toISOString();
  writeFileSync(join(OUT, 'results.json'), JSON.stringify({ ranAt: stamp, parts }, null, 2) + '\n');
  const md: string[] = [
    '# Evaluation report',
    '',
    `Run ${stamp.slice(0, 16).replace('T', ' ')} UTC with \`npm run eval\`. Expected answers were written by hand from the city's documents before the code ran, and are not edited to match it.`,
    '',
    '| Part | Passed |',
    '| --- | --- |',
    ...parts.map((p) => `| ${p.title} | ${p.passed} / ${p.total} |`),
    '',
  ];
  md.push(...blindSection());
  for (const p of parts) {
    md.push(`## ${p.title}`, '', `${p.passed} of ${p.total} passed.`, '');
    for (const n of p.notes) md.push(n, '');
    if (p.rows.length) md.push(table(p.rows, Object.keys(p.rows[0])), '');
  }
  writeFileSync(join(OUT, 'report.md'), md.join('\n'));
  for (const p of parts) console.log(`${p.passed}/${p.total}  ${p.title}`);
  const failed = parts.flatMap((p) => p.rows.filter((r) => r.ok === false).map((r) => `${p.id}: ${JSON.stringify(r)}`));
  if (failed.length) console.log(`\nFailures:\n${failed.join('\n')}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

// Re-exported for live-parts.ts.
export { answerQuestion, read, DATA, ROOT, type PartResult };
