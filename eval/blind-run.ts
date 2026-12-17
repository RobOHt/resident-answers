/** `npx tsx eval/blind-run.ts v1` scores the blind set and saves docs/eval/blind-v1.json. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../src/refresh/http';
import { scoreBlind } from './blind';

const tag = process.argv[2] ?? 'run';
const rows = scoreBlind();
const passed = rows.filter((r) => r.ok).length;
const byLang = (l: string) => `${rows.filter((r) => r.lang === l && r.ok).length}/${rows.filter((r) => r.lang === l).length}`;
console.log(`${tag}: ${passed}/${rows.length} (English ${byLang('en')}, Arabic ${byLang('ar')})`);
for (const r of rows.filter((x) => !x.ok)) console.log(`  FAIL [${r.lang}] ${r.question}\n       ${r.problems}`);
mkdirSync(join(ROOT, 'docs', 'eval'), { recursive: true });
writeFileSync(join(ROOT, 'docs', 'eval', `blind-${tag}.json`), JSON.stringify({ tag, ranAt: new Date().toISOString(), passed, total: rows.length, rows }, null, 2) + '\n');
