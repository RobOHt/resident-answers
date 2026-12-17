/**
 * The city buildings residents ask about, the words people use for them in English and Arabic,
 * and the logic that decides whether one is open on a given date.
 */
import { addDays, formatClock, weekdayIndex } from './time';
import type { Facility, FacilitiesFile, HolidayClosure, Notice, NoticeEffect, NoticesFile, Source } from './types';

export interface FacilityLexiconEntry {
  id: string;
  name: string;
  nameAr: string;
  /** The English name as it reads inside a sentence, with "the" where English needs it. */
  inSentence: string;
  /** Grammatical gender of the Arabic name, for agreement ("مغلق" or "مغلقة"). */
  genderAr: 'm' | 'f';
  /** Regular expression fragments, matched case-insensitively on word boundaries. */
  aliases: string[];
  aliasesAr: string[];
}

/** City-run buildings. "City buildings" and "city facilities" in a notice mean all of these unless the notice lists them. */
export const FACILITY_LEXICON: FacilityLexiconEntry[] = [
  {
    id: 'city-hall',
    name: 'City Hall',
    inSentence: 'City Hall',
    nameAr: 'مبنى البلدية',
    genderAr: 'm',
    aliases: ['city hall', 'city offices?', 'municipal offices?', "(?:city )?clerk(?:'?s)? office", "treasur(?:er|y)(?:'?s)? office", 'building department', 'assessing office', 'passport office'],
    aliasesAr: ['مبنى البلدية', 'دار البلدية', 'مكاتب البلدية', 'قاعة المدينة', 'سيتي هول', 'البلدية', 'مكتب الجوازات', 'مكتب جوازات السفر', 'مكتب الكاتب', 'مكتب كاتب المدينة', 'مكتب الخزينة', 'مكتب أمين الخزينة', 'مكتب التقييم'],
  },
  {
    id: 'dpw',
    name: 'Department of Public Works',
    inSentence: 'the Department of Public Works (DPW)',
    nameAr: 'دائرة الأشغال العامة',
    genderAr: 'f',
    aliases: ['dpw', 'public works', 'department of public works'],
    aliasesAr: ['الأشغال العامة', 'الاشغال العامة', 'دائرة الأشغال'],
  },
  {
    id: 'library',
    name: 'Public Library',
    inSentence: 'the Public Library',
    nameAr: 'المكتبة العامة',
    genderAr: 'f',
    aliases: ['(?:public )?library'],
    aliasesAr: ['المكتبة العامة', 'المكتبة'],
  },
  {
    id: 'community-center',
    name: 'Community Center',
    inSentence: 'the Community Center',
    nameAr: 'المركز المجتمعي',
    genderAr: 'm',
    aliases: ['community center', 'community centre', 'rec(?:reation)? center'],
    aliasesAr: ['المركز المجتمعي', 'مركز المجتمع', 'المركز الاجتماعي'],
  },
  {
    id: 'senior-center',
    name: 'Senior Center',
    inSentence: 'the Senior Center',
    nameAr: 'مركز كبار السن',
    genderAr: 'm',
    aliases: ['senior(?:s|\'s)? center', 'senior(?:s|\'s)? centre'],
    aliasesAr: ['مركز كبار السن', 'مركز المسنين'],
  },
  {
    id: 'nature-center',
    name: 'Nature Center',
    inSentence: 'the Nature Center',
    nameAr: 'مركز الطبيعة',
    genderAr: 'm',
    aliases: ['nature center', 'nature centre'],
    aliasesAr: ['مركز الطبيعة'],
  },
  {
    id: 'conservatory',
    name: 'Conservatory',
    inSentence: 'the Conservatory',
    nameAr: 'البيت الزجاجي (Conservatory)',
    genderAr: 'm',
    aliases: ['conservatory'],
    aliasesAr: ['البيت الزجاجي', 'الدفيئة'],
  },
  {
    id: 'district-court',
    name: '41-A District Court',
    inSentence: 'the 41-A District Court',
    nameAr: 'محكمة المقاطعة 41-A',
    genderAr: 'f',
    aliases: ['41-?a district court', 'district court'],
    aliasesAr: ['محكمة المقاطعة', 'المحكمة'],
  },
  {
    id: 'athletic-hub',
    name: 'Athletic Hub',
    inSentence: 'the Athletic Hub',
    nameAr: 'المركز الرياضي (Athletic Hub)',
    genderAr: 'm',
    aliases: ['athletic hub'],
    aliasesAr: ['المركز الرياضي'],
  },
];

export const ALL_CITY_FACILITIES = FACILITY_LEXICON.map((f) => f.id);

/** Words that mean "every city building" in a notice or a question. */
const COLLECTIVE_EN = /\b(?:all (?:other )?)?city (?:buildings|facilities)\b|\ball city offices\b/i;
const COLLECTIVE_AR = /مباني البلدية|مرافق البلدية|منشآت البلدية/u;

export interface FacilityMention {
  id: string;
  index: number;
  text: string;
}

function aliasRegex(aliases: string[], arabic: boolean): RegExp {
  const body = aliases.join('|');
  return arabic ? new RegExp(`(?:${body})`, 'gu') : new RegExp(`\\b(?:${body})\\b`, 'gi');
}

/** Specific facilities named in the text, earliest first, longest match winning where names overlap. */
export function findFacilities(text: string): FacilityMention[] {
  const hits: (FacilityMention & { end: number })[] = [];
  for (const f of FACILITY_LEXICON) {
    for (const [aliases, arabic] of [[f.aliases, false], [f.aliasesAr, true]] as const) {
      for (const m of text.matchAll(aliasRegex(aliases, arabic))) {
        hits.push({ id: f.id, index: m.index!, text: m[0], end: m.index! + m[0].length });
      }
    }
  }
  hits.sort((a, b) => a.index - b.index || b.end - a.end);
  const kept: typeof hits = [];
  for (const h of hits) {
    if (kept.some((k) => h.index < k.end && k.index < h.end)) continue;
    kept.push(h);
  }
  return kept.map(({ end: _e, ...h }) => h);
}

export function mentionsAllCityBuildings(text: string): boolean {
  return COLLECTIVE_EN.test(text) || COLLECTIVE_AR.test(text);
}

export function lexiconEntry(id: string): FacilityLexiconEntry | undefined {
  return FACILITY_LEXICON.find((f) => f.id === id);
}

// ---------------------------------------------------------------------------------------------------------
// Status for one facility on one date.

export type FacilityStatusKind =
  | 'closed' // closed all day by a notice or a holiday
  | 'partial' // closed for part of the day by a notice
  | 'open' // regular hours apply and no notice changes them
  | 'closed-regular' // not a regular opening day (for example Sunday)
  | 'closed-season' // opens only in another season (for example May to October)
  | 'unknown'; // no hours on file and no notice

export interface FacilityStatus {
  facility: { id: string; name: string; nameAr: string };
  date: string;
  status: FacilityStatusKind;
  /** Regular hours for that weekday, if any. */
  regularHours: { open: string; close: string; note?: string }[];
  /** For partial days: the time it opens and the time it closes, if the notice gives them. */
  opensAt?: string;
  closesAt?: string;
  /** Notice sentences that decided the status, verbatim. */
  noticeSentences: string[];
  /** The same sentences with the notice each came from. Near copies (the pop-up and the calendar often say the same thing) appear once. */
  noticeQuotes: { text: string; notice: string; url: string }[];
  notices: Pick<Notice, 'id' | 'title' | 'url' | 'source' | 'displayFrom' | 'displayUntil' | 'lastModified'>[];
  holiday?: HolidayClosure;
  /** For closed-season: the seasons the city publishes hours for. */
  season?: string[];
  /** Next date the facility opens, when it is closed on the requested date. */
  nextOpen?: { date: string; open: string };
  noticesCheckedAt: string | null;
  sources: Source[];
}

const STOP = new Set(['a', 'an', 'the', 'for', 'on', 'will', 'be', 'is', 'are', 'and', 'of', 'to', 'at', 'staff']);
const wordSet = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w)));

/** Sentences in order, without exact or near copies ("for a staff in-service day" and "for an in-service day"). */
export function distinctSentences(sentences: string[]): string[] {
  const out: string[] = [];
  for (const s of sentences) {
    const w = wordSet(s);
    const near = out.some((o) => {
      const v = wordSet(o);
      const shared = [...w].filter((x) => v.has(x)).length;
      return shared / Math.max(1, Math.max(w.size, v.size)) >= 0.85;
    });
    if (!near) out.push(s);
  }
  return out;
}

function effectsFor(notices: Notice[], facilityId: string, date: string): { effect: NoticeEffect; notice: Notice }[] {
  const out: { effect: NoticeEffect; notice: Notice }[] = [];
  for (const n of notices) {
    for (const e of n.effects) if (e.facility === facilityId && e.date === date) out.push({ effect: e, notice: n });
  }
  return out;
}

function regularHoursFor(f: Facility | undefined, date: string) {
  if (!f) return [];
  const wd = weekdayIndex(date);
  return f.hours
    .filter((h) => h.days.includes(wd) && (!h.from || date >= h.from) && (!h.to || date <= h.to))
    .map((h) => ({ open: h.open, close: h.close, note: h.note }));
}

/**
 * Decides whether a facility is open on a date. Notices for that date always win over regular hours,
 * and the answer is never "open" unless the notices were actually checked.
 */
export function facilityStatus(
  facilityId: string,
  date: string,
  facilities: FacilitiesFile,
  notices: NoticesFile | null,
): FacilityStatus {
  const lex = lexiconEntry(facilityId);
  const f = facilities.facilities.find((x) => x.id === facilityId);
  const name = f?.name ?? lex?.name ?? facilityId;
  const nameAr = f?.nameAr ?? lex?.nameAr ?? name;
  const regular = regularHoursFor(f, date);
  const noticeList = notices?.notices ?? [];
  const hits = effectsFor(noticeList, facilityId, date);
  const holiday = facilities.holidayClosures.find((h) => h.date === date && h.facilities.includes(facilityId));

  const sources: Source[] = [];
  const seen = new Set<string>();
  for (const h of hits) {
    if (seen.has(h.notice.id)) continue;
    seen.add(h.notice.id);
    sources.push({
      kind: 'notice',
      title: h.notice.title,
      url: h.notice.url,
      checkedAt: notices?.checkedAt,
      quote: h.effect.sentence,
    });
  }
  if (holiday) sources.push(holiday.source);
  if (f?.source) sources.push(f.source);

  const status: FacilityStatus = {
    facility: { id: facilityId, name, nameAr },
    date,
    status: 'unknown',
    regularHours: regular,
    noticeSentences: distinctSentences(hits.map((h) => h.effect.sentence)),
    noticeQuotes: distinctSentences(hits.map((h) => h.effect.sentence)).map((text) => {
      const n = hits.find((h) => h.effect.sentence === text)!.notice;
      return { text, notice: n.title, url: n.url };
    }),
    notices: [...new Map(hits.map((h) => [h.notice.id, h.notice])).values()].map((n) => ({
      id: n.id,
      title: n.title,
      url: n.url,
      source: n.source,
      displayFrom: n.displayFrom,
      displayUntil: n.displayUntil,
      lastModified: n.lastModified,
    })),
    holiday,
    noticesCheckedAt: notices?.checkedAt ?? null,
    sources,
  };

  const kinds = new Set(hits.map((h) => h.effect.kind));
  const opensAt = hits.find((h) => h.effect.kind === 'opens_at')?.effect.time;
  const closesAt = hits.find((h) => h.effect.kind === 'closes_at')?.effect.time;

  if (kinds.has('closed') && opensAt) {
    status.status = 'partial';
    status.opensAt = opensAt;
  } else if (kinds.has('closed')) {
    status.status = 'closed';
  } else if (closesAt) {
    status.status = 'partial';
    status.closesAt = closesAt;
  } else if (holiday) {
    status.status = 'closed';
  } else if (!notices) {
    // Without the notices we cannot rule out a closure, so we never claim the building is open.
    status.status = 'unknown';
  } else if (regular.length > 0) {
    status.status = 'open';
  } else if (f && f.hours.some((h) => h.days.includes(weekdayIndex(date)) && ((h.from && date < h.from) || (h.to && date > h.to)))) {
    status.status = 'closed-season';
    status.season = [...new Set(f.hours.filter((h) => h.season).map((h) => h.season!))];
  } else if (f && f.hours.length > 0) {
    status.status = 'closed-regular';
  } else {
    status.status = 'unknown';
  }

  if (status.status === 'closed' || status.status === 'closed-regular' || status.status === 'closed-season') {
    status.nextOpen = nextOpenDate(facilityId, date, facilities, noticeList);
  }
  return status;
}

/** The first later date within two weeks with regular hours and no closing notice or holiday. */
export function nextOpenDate(
  facilityId: string,
  after: string,
  facilities: FacilitiesFile,
  notices: Notice[],
): { date: string; open: string } | undefined {
  const f = facilities.facilities.find((x) => x.id === facilityId);
  if (!f) return undefined;
  for (let i = 1; i <= 14; i++) {
    const d = addDays(after, i);
    const hours = regularHoursFor(f, d);
    if (hours.length === 0) continue;
    if (facilities.holidayClosures.some((h) => h.date === d && h.facilities.includes(facilityId))) continue;
    const e = effectsFor(notices, facilityId, d);
    if (e.some((x) => x.effect.kind === 'closed')) continue;
    return { date: d, open: hours[0].open };
  }
  return undefined;
}

export function describeHours(hours: { open: string; close: string }[], lang: 'en' | 'ar'): string {
  const sep = lang === 'ar' ? ' و' : ' and ';
  return hours
    .map((h) => (lang === 'ar' ? `من ${formatClock(h.open, 'ar')} إلى ${formatClock(h.close, 'ar')}` : `${formatClock(h.open)} to ${formatClock(h.close)}`))
    .join(sep);
}
