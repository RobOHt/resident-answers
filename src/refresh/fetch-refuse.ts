/** Reads this year's refuse holiday delays and the curbside rules from the city's Refuse Collection page. */
import type { CityConfig } from '../city/sterling-heights';
import { htmlToText, splitSentences } from '../core/notices';
import { parseDelayRule } from '../core/refuse';
import type { RefuseDelay, RefuseFile } from '../core/types';
import { findDates } from '../nlu/dates';
import { httpGet } from './http';

/** Parses "Christmas Day - Friday, Dec. 25, 2026, one day delay Friday only". */
export function parseDelayLine(line: string, refDate: string): RefuseDelay | null {
  const text = line.replace(/\s+/g, ' ').trim();
  const dates = findDates(text, refDate, { mode: 'notice' }).filter((d) => d.kind === 'absolute');
  if (!dates.length) return null;
  const date = dates[0];
  const holiday = text.slice(0, text.indexOf(' - ') > 0 ? text.indexOf(' - ') : date.index).replace(/[-,\s]+$/, '').trim();
  const afterDate = text.slice(text.indexOf(date.text) + date.text.length).replace(/^[\s,]+/, '');
  const rule = parseDelayRule(afterDate);
  if (!rule) return null;
  return { holiday, date: date.date, ruleVerbatim: afterDate, ...rule };
}

export function parseRefusePage(html: string, refDate: string): { delays: RefuseDelay[]; rules: string[] } {
  const delays: RefuseDelay[] = [];
  const h = html.search(/<h\d[^>]*>[^<]*Collection Delays[^<]*<\/h\d>/i);
  if (h >= 0) {
    const ul = html.slice(h).match(/<ul[^>]*>([\s\S]*?)<\/ul>/i);
    if (ul) {
      for (const li of ul[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)) {
        const d = parseDelayLine(htmlToText(li[1]), refDate);
        if (d) delays.push(d);
      }
    }
  }
  const text = htmlToText(html);
  const rules = splitSentences(text).filter((s) =>
    /no refuse or yard waste should be placed at curbside|must be out by 7|carts? lids? (?:are )?closed|lid opening facing/i.test(s),
  );
  return { delays, rules: [...new Set(rules)] };
}

export async function fetchRefuse(city: CityConfig, now = new Date(), previous: RefuseFile | null = null): Promise<RefuseFile> {
  const checkedAt = now.toISOString();
  try {
    const { status, text } = await httpGet(city.endpoints.refusePage);
    if (status !== 200) throw new Error(`HTTP ${status}`);
    const ref = checkedAt.slice(0, 10);
    const { delays, rules } = parseRefusePage(text, ref);
    if (!delays.length) throw new Error('No delay list found on the page');
    return { city: city.id, checkedAt, url: city.endpoints.refusePage, ok: true, delays, rules: rules.map((r) => ({ text: r, url: city.endpoints.refusePage })) };
  } catch (e) {
    if (previous) return { ...previous, ok: false };
    throw e;
  }
}
