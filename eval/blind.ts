/** Scores the parser on the blind set (eval/understanding-blind.json), written by an agent that never saw the parser. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { StreetIndex } from '../src/core/address';
import { parseQuestion } from '../src/nlu/parse';
import { ROOT } from '../src/refresh/http';

export interface BlindCase {
  q: string;
  intents: string[];
  date?: string;
  facilities?: string[];
  address?: string;
  project?: string;
}

export interface BlindRow {
  question: string;
  lang: string;
  ok: boolean;
  problems: string;
}

export function scoreBlind(file = join(ROOT, 'eval', 'understanding-blind.json')): BlindRow[] {
  const spec = JSON.parse(readFileSync(file, 'utf8')) as { today: string; cases: BlindCase[] };
  const streets = new StreetIndex(JSON.parse(readFileSync(join(ROOT, 'web', 'public', 'data', 'streets.json'), 'utf8')));
  const rows: BlindRow[] = [];
  for (const c of spec.cases) {
    const p = parseQuestion(c.q, spec.today, streets);
    const problems: string[] = [];
    if (JSON.stringify([...p.intents].sort()) !== JSON.stringify([...c.intents].sort())) {
      problems.push(`intents ${JSON.stringify(p.intents)} expected ${JSON.stringify(c.intents)}`);
    }
    if (c.date && p.dates[0]?.date !== c.date) problems.push(`date ${p.dates[0]?.date ?? 'none'} expected ${c.date}`);
    if (c.facilities && JSON.stringify([...p.facilities].sort()) !== JSON.stringify([...c.facilities].sort())) {
      problems.push(`facilities ${JSON.stringify(p.facilities)} expected ${JSON.stringify(c.facilities)}`);
    }
    const addr = p.address ? `${p.address.number} ${p.address.street}` : undefined;
    if (c.address && addr !== c.address) problems.push(`address ${addr ?? 'none'} expected ${c.address}`);
    if (c.project && p.project !== c.project) problems.push(`project ${p.project ?? 'none'} expected ${c.project}`);
    rows.push({ question: c.q, lang: p.lang, ok: problems.length === 0, problems: problems.join('; ') });
  }
  return rows;
}
