/**
 * Reads a city notice ("City buildings will be closed on Thursday, Dec. 17 ...") into effects:
 * which facility, which date, closed or open at a time. The wording is kept verbatim next to every effect,
 * so an answer can always quote the sentence it relied on.
 */
import { findDates } from '../nlu/dates';
import { ALL_CITY_FACILITIES, findFacilities, mentionsAllCityBuildings } from './facilities';
import { addDays, diffDays } from './time';
import type { Notice, NoticeEffect, NoticeEffectKind } from './types';

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&nbsp;': ' ',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&ndash;': '-',
  '&mdash;': '-',
  '&rsquo;': "'",
  '&lsquo;': "'",
  '&ldquo;': '"',
  '&rdquo;': '"',
};

export function htmlToText(html: string): string {
  return html
    .replace(/<\s*(br|\/p|\/div|\/li|\/h\d)\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/gi, (e) => ENTITIES[e.toLowerCase()] ?? (e.startsWith('&#') ? String.fromCharCode(+e.slice(2, -1)) : ' '))
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

// Abbreviations whose period does not end a sentence.
const ABBREVIATIONS = [
  'a.m.', 'p.m.', 'Jan.', 'Feb.', 'Mar.', 'Apr.', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Sept.', 'Oct.', 'Nov.', 'Dec.',
  'Mon.', 'Tue.', 'Tues.', 'Wed.', 'Thu.', 'Thur.', 'Thurs.', 'Fri.', 'Sat.', 'Sun.', 'St.', 'Rd.', 'Ave.', 'Dr.',
  'Mr.', 'Mrs.', 'Ms.', 'No.', 'Dept.', 'approx.', 'e.g.', 'i.e.', 'etc.',
];

// After "5 p.m." a capitalised word usually starts a new sentence, unless it is a day or month name.
const NOT_A_NEW_SENTENCE = /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/;

export function splitSentences(text: string): string[] {
  let protectedText = text.replace(/\b([ap])\.\s?m\.(\s+)([A-Z][A-Za-z]*)/g, (m, ap: string, _sp: string, word: string) =>
    NOT_A_NEW_SENTENCE.test(word) ? m : `${ap}.m.\n${word}`,
  );
  ABBREVIATIONS.forEach((abbr, i) => {
    const re = new RegExp(abbr.replace(/\./g, '\\.'), 'gi');
    protectedText = protectedText.replace(re, (m) => m.replace(/\./g, `\u0000${i}\u0000`));
  });
  const parts = protectedText
    .split(/(?<=[.!?؟])\s+|\n+/)
    .map((s) => s.replace(/\u0000\d+\u0000/g, '.').trim())
    .filter(Boolean);
  return parts;
}

/** "5 p.m.", "5:30 PM", "noon" to "17:00". */
export function findTime(sentence: string): string | undefined {
  if (/\bnoon\b/i.test(sentence)) return '12:00';
  const m = sentence.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)/i);
  if (!m) return undefined;
  let h = +m[1] % 12;
  if (/p/i.test(m[3])) h += 12;
  return `${String(h).padStart(2, '0')}:${m[2] ?? '00'}`;
}

function classify(sentence: string): { kind: NoticeEffectKind; time?: string } | null {
  const s = sentence.toLowerCase();
  const time = findTime(sentence);
  if (/\b(resume|reopen(?:s|ing)? (?:on|for regular)|normal (?:operations|hours|schedule)|regular (?:hours|schedule))\b/.test(s)) {
    if (!/\bclosed\b/.test(s)) return { kind: 'normal' };
  }
  if (time && /\b(open|opens|opening|reopen|reopens)\b/.test(s)) return { kind: 'opens_at', time };
  if (time && /\b(close|closes|closing|close early)\b/.test(s) && !/\bclosed\b/.test(s)) return { kind: 'closes_at', time };
  if (/\b(closed|closure|closures|will close|not be open|be closed)\b/.test(s)) return { kind: 'closed' };
  if (/\b(delay|delayed|delays|postponed|rescheduled)\b/.test(s)) return { kind: 'delay' };
  if (/مغلق|مغلقة|ستغلق|ستُغلق|إغلاق/.test(sentence)) return { kind: 'closed' };
  return null;
}

/** "City facilities include City Hall, DPW, Library ..." defines what "city buildings" means in this notice. */
function definitionOfAll(sentence: string): string[] | null {
  if (!/\b(include|includes|including|are|means)\b/i.test(sentence)) return null;
  if (!mentionsAllCityBuildings(sentence) && !/\bcity facilities\b/i.test(sentence)) return null;
  const listed = findFacilities(sentence).map((f) => f.id);
  return listed.length >= 2 ? [...new Set(listed)] : null;
}

export interface ExtractedNotice {
  dates: string[];
  effects: NoticeEffect[];
}

/**
 * "Dec. 24 through Jan. 1", "Dec. 24 to Dec. 26" and "Dec. 24-26" cover every day in between.
 * Ranges longer than 31 days are left as their two end dates, since a notice that long is not a closure.
 */
export function expandRanges(sentence: string, mentions: { date: string; text: string; index: number }[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < mentions.length; i++) {
    const a = mentions[i];
    out.push(a.date);
    const b = mentions[i + 1];
    if (!b) continue;
    const between = sentence.slice(a.index + a.text.length, b.index);
    if (!/^\s*(?:through|thru|to|until|till|-|–|and ending)\s*$/i.test(between)) continue;
    const span = diffDays(a.date, b.date);
    if (span <= 0 || span > 31) continue;
    for (let k = 1; k < span; k++) out.push(addDays(a.date, k));
  }
  // "Dec. 24 and 25": a second bare day number in the same month.
  for (const m of sentence.matchAll(/\b((?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}))(?:st|nd|rd|th)?\s+(?:and|&)\s+(\d{1,2})(?:st|nd|rd|th)?\b(?!\s*(?:a\.?m|p\.?m|:|\/))/gi)) {
    const start = mentions.find((x) => x.index === m.index);
    if (!start) continue;
    const gap = +m[3] - +m[2];
    if (gap > 0 && gap <= 31) out.push(addDays(start.date, gap));
  }
  // "Dec. 24-26": a month day followed by a bare day number.
  for (const m of sentence.matchAll(/\b((?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}))\s*[-–]\s*(\d{1,2})\b(?!\s*(?:a\.?m|p\.?m|:))/gi)) {
    const start = mentions.find((x) => x.index === m.index);
    if (!start) continue;
    const span = +m[3] - +m[2];
    if (span <= 0 || span > 31) continue;
    for (let k = 1; k <= span; k++) out.push(addDays(start.date, k));
  }
  return [...new Set(out)].sort();
}

/**
 * Turns the title and text of a notice into effects. `refDate` places dates without a year (the notice's
 * display start or last edit, so "Dec. 17" in a notice edited on 2026-12-08 is 2026-12-17).
 */
export function extractNotice(title: string, text: string, refDate: string): ExtractedNotice {
  const sentences = splitSentences(text);
  const allDefinition = sentences.map(definitionOfAll).find((d) => d) ?? null;
  const everyone = allDefinition ?? ALL_CITY_FACILITIES;
  const effects: NoticeEffect[] = [];
  const allDates = new Set<string>();
  let carried: string[] = [];
  // Facilities that got their own, more specific instruction (for example "will open at 5 p.m.").
  const specific = new Map<string, Set<string>>();

  for (const sentence of sentences) {
    // In a notice, explicit dates carry the meaning. A holiday name next to one is the reason
    // ("closed Monday, July 5, in observance of Independence Day"), and a bare weekday names a collection
    // route ("Thursday collection will be picked up Friday"), so neither adds a date of its own.
    const found = findDates(sentence, refDate, { mode: 'notice' }).filter((d) => d.kind !== 'relative' && d.kind !== 'weekday');
    const hasExplicit = found.some((d) => d.kind === 'absolute');
    const dates = expandRanges(sentence, found.filter((d) => !(hasExplicit && d.kind === 'holiday')));
    dates.forEach((d) => allDates.add(d));
    if (definitionOfAll(sentence)) continue;
    const effectDates = dates.length ? dates : carried;
    if (dates.length) carried = dates;
    const cls = classify(sentence);
    // "City offices will be closed" in a notice that lists the city's facilities means all of them.
    const collective = mentionsAllCityBuildings(sentence) || (allDefinition !== null && /\bcity offices\b/i.test(sentence));
    let facilities = [...new Set(findFacilities(sentence).map((f) => f.id))].filter(
      (id) => !(collective && id === 'city-hall' && /\bcity offices\b/i.test(sentence) && !/\bcity hall\b/i.test(sentence)),
    );
    const others = /\ball other\b|\bother city\b/i.test(sentence);
    if (collective) {
      const base = others
        ? everyone.filter((id) => !effectDates.some((d) => specific.get(d)?.has(id)))
        : everyone;
      facilities = [...new Set([...facilities, ...base])];
    }
    // A sentence about the city's buildings with no building named, in a closure notice, means all of them.
    if (!facilities.length && cls?.kind === 'closed' && /\b(city|offices|buildings|facilities)\b/i.test(sentence)) {
      facilities = [...everyone];
    }
    if (!cls || !facilities.length || !effectDates.length) continue;
    for (const date of effectDates) {
      for (const facility of facilities) {
        effects.push({ facility, date, kind: cls.kind, time: cls.time, sentence });
        if (!collective && (cls.kind === 'opens_at' || cls.kind === 'closes_at')) {
          if (!specific.has(date)) specific.set(date, new Set());
          specific.get(date)!.add(facility);
        }
      }
    }
  }

  // A later "resume on Friday" sentence says nothing about Thursday; and "normal" never cancels a closure
  // on the same date, which a notice would not say in one breath.
  return { dates: [...allDates].sort(), effects };
}

/** Builds a Notice from the CivicPlus splash modal JSON. */
export function noticeFromSplash(
  json: {
    Id?: number;
    Title?: string;
    Content?: string;
    StartDate?: string;
    StartTime?: string;
    EndDate?: string;
    EndTime?: string;
    LastModifiedOn?: string;
  },
  pageUrl: string,
  fallbackRef: string,
): Notice | null {
  if (!json || !json.Title || !json.Content) return null;
  const text = htmlToText(json.Content);
  const toIso = (date?: string, time?: string) => {
    if (!date) return undefined;
    const m = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return undefined;
    const t = (time ?? '12:00 AM').match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    let h = t ? +t[1] % 12 : 0;
    if (t && /pm/i.test(t[3])) h += 12;
    return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}T${String(h).padStart(2, '0')}:${t ? t[2] : '00'}`;
  };
  const displayFrom = toIso(json.StartDate, json.StartTime);
  const displayUntil = toIso(json.EndDate, json.EndTime);
  const lastModified = json.LastModifiedOn?.slice(0, 19);
  const ref = (displayFrom ?? lastModified ?? fallbackRef).slice(0, 10);
  const { dates, effects } = extractNotice(json.Title, text, ref);
  return {
    id: `splash-${json.Id ?? 'home'}-${(lastModified ?? '').replace(/\D/g, '')}`,
    source: 'splash',
    title: json.Title.trim(),
    text,
    url: pageUrl,
    displayFrom,
    displayUntil,
    lastModified,
    dates,
    effects,
  };
}
