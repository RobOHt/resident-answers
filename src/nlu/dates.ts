/**
 * Finds the dates a sentence talks about, in English and Arabic, relative to a reference date.
 * Used for residents' questions ("is City Hall open tomorrow") and for the city's own notices
 * ("closed on Thursday, Dec. 17").
 */
import {
  addDays,
  compareYmd,
  diffDays,
  HolidayId,
  holidayDate,
  isYmd,
  mondayOf,
  nextWeekday,
  partsOf,
  upcomingHoliday,
  weekdayIndex,
  ymd,
} from '../core/time';

export interface DateMention {
  date: string;
  text: string;
  index: number;
  kind: 'relative' | 'weekday' | 'absolute' | 'holiday';
  holiday?: HolidayId;
}

export interface WeekMention {
  which: 'this' | 'next';
  monday: string;
  text: string;
  index: number;
}

export interface FindDatesOptions {
  /**
   * How a month and day without a year is placed. "question": the next occurrence, allowing two weeks back.
   * "notice": close to the notice's own date, allowing a month back.
   */
  mode?: 'question' | 'notice';
}

/** Arabic-Indic and Persian digits to ASCII, so "١٧ ديسمبر" parses like "17 ديسمبر". */
export function normalizeDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0));
}

const MONTHS_EN: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

const MONTHS_AR: [RegExp, number][] = [
  [/يناير|كانون الثاني/, 1],
  [/فبراير|شباط/, 2],
  [/مارس|آذار|اذار/, 3],
  [/أبريل|ابريل|إبريل|نيسان/, 4],
  [/مايو|أيار|ايار/, 5],
  [/يونيو|يونيه|حزيران/, 6],
  [/يوليو|يوليه|تموز/, 7],
  [/أغسطس|اغسطس|آب/, 8],
  [/سبتمبر|أيلول|ايلول/, 9],
  [/أكتوبر|اكتوبر|تشرين الأول|تشرين الاول/, 10],
  [/نوفمبر|تشرين الثاني/, 11],
  [/ديسمبر|كانون الأول|كانون الاول/, 12],
];
const MONTH_AR_ALT = 'يناير|كانون الثاني|فبراير|شباط|مارس|آذار|اذار|أبريل|ابريل|إبريل|نيسان|مايو|أيار|ايار|يونيو|يونيه|حزيران|يوليو|يوليه|تموز|أغسطس|اغسطس|آب|سبتمبر|أيلول|ايلول|أكتوبر|اكتوبر|تشرين الأول|تشرين الاول|نوفمبر|تشرين الثاني|ديسمبر|كانون الأول|كانون الاول';

const WEEKDAYS_EN: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
  sun: 0, mon: 1, tue: 2, tues: 2, wed: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6,
};

const WEEKDAYS_AR: [RegExp, number][] = [
  [/^(?:الأحد|الاحد)$/, 0],
  [/^(?:الاثنين|الإثنين|الأثنين)$/, 1],
  [/^الثلاثاء$/, 2],
  [/^(?:الأربعاء|الاربعاء)$/, 3],
  [/^الخميس$/, 4],
  [/^(?:الجمعة|الجمعه)$/, 5],
  [/^السبت$/, 6],
];
const WEEKDAY_AR_ALT = 'الأحد|الاحد|الاثنين|الإثنين|الأثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|الجمعه|السبت';

const HOLIDAYS_EN: [RegExp, HolidayId][] = [
  [/\bchristmas eve\b|\bxmas eve\b/i, 'christmas-eve'],
  [/\bnew year'?s eve\b|\bnye\b/i, 'new-years-eve'],
  [/\bday after thanksgiving\b|\bblack friday\b/i, 'day-after-thanksgiving'],
  [/\bchristmas(?: day)?\b|\bxmas\b/i, 'christmas'],
  [/\bnew year'?s(?: day)?\b|\bnew years\b/i, 'new-years-day'],
  [/\bthanksgiving(?: day)?\b/i, 'thanksgiving'],
  [/\bmemorial day\b/i, 'memorial-day'],
  [/\blabou?r day\b/i, 'labor-day'],
  [/\b(?:july 4(?:th)?|4th of july|fourth of july|independence day)\b/i, 'independence-day'],
  [/\bjuneteenth\b/i, 'juneteenth'],
  [/\b(?:mlk day|martin luther king(?: jr\.?)?(?: day)?)\b/i, 'mlk-day'],
  [/\bpresidents'? day\b/i, 'presidents-day'],
  [/\bveterans'? day\b/i, 'veterans-day'],
];

const HOLIDAYS_AR: [RegExp, HolidayId][] = [
  [/ليلة عيد الميلاد|ليلة الكريسماس/, 'christmas-eve'],
  [/ليلة رأس السنة|ليلة راس السنة/, 'new-years-eve'],
  [/عيد الميلاد|الكريسماس|الكريسمس|كريسماس/, 'christmas'],
  [/رأس السنة|راس السنة|السنة الجديدة/, 'new-years-day'],
  [/عيد الشكر/, 'thanksgiving'],
  [/يوم الذكرى/, 'memorial-day'],
  [/عيد العمال/, 'labor-day'],
  [/عيد الاستقلال|الرابع من يوليو/, 'independence-day'],
];

/** Places a month and day in the right year relative to the reference date. */
function placeYear(month: number, day: number, ref: string, mode: 'question' | 'notice'): string | null {
  const { y } = partsOf(ref);
  const candidate = ymd(y, month, day);
  if (!isYmd(candidate)) return null;
  const back = mode === 'notice' ? 30 : 14;
  return diffDays(ref, candidate) < -back ? ymd(y + 1, month, day) : candidate;
}

function normalizeYear(y: number): number {
  return y < 100 ? 2000 + y : y;
}

interface Span {
  start: number;
  end: number;
}
const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;

/**
 * Every date mentioned in the text, in order of position. Weekday names that sit next to an explicit date
 * ("Thursday, Dec. 17") belong to that date and are not reported on their own.
 */
export function findDates(rawText: string, today: string, opts: FindDatesOptions = {}): DateMention[] {
  const mode = opts.mode ?? 'question';
  // "16 1/2 Mile Road" is a street, not January 2nd.
  const text = normalizeDigits(rawText)
    .replace(/[‘’]/g, "'")
    .replace(/(\d+)\s+1\/2\b/g, (_m, n) => `${n} ½`);
  const found: (DateMention & Span)[] = [];
  const add = (m: DateMention, start: number, end: number) => {
    if (found.some((f) => overlaps(f, { start, end }))) return;
    found.push({ ...m, start, end });
  };

  // ISO dates.
  for (const m of text.matchAll(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g)) {
    const d = ymd(+m[1], +m[2], +m[3]);
    if (isYmd(d)) add({ date: d, text: m[0], index: m.index!, kind: 'absolute' }, m.index!, m.index! + m[0].length);
  }

  // Numeric dates: 12/17 or 12/17/2026 in the US order. "31/12" can only be day first, and Arabic writers
  // put the day first, so an Arabic question reads 3/12 as the 3rd of December.
  const arabicText = /[\u0600-\u06FF]/.test(text);
  for (const m of text.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d/])/g)) {
    let month = +m[1];
    let day = +m[2];
    if ((month > 12 && day <= 12) || (arabicText && day <= 12)) [month, day] = [day, month];
    if (month < 1 || month > 12 || day < 1 || day > 31) continue;
    const d = m[3] ? ymd(normalizeYear(+m[3]), month, day) : placeYear(month, day, today, mode);
    if (d && isYmd(d)) add({ date: d, text: m[0], index: m.index!, kind: 'absolute' }, m.index!, m.index! + m[0].length);
  }

  // English month names, either "Dec. 17, 2026" or "17 December".
  const monthRe = '(jan|feb|mar|apr|may|jun|jul|aug|sept|sep|oct|nov|dec)[a-z]*\\.?';
  for (const m of text.matchAll(new RegExp(`\\b${monthRe}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`, 'gi'))) {
    const month = MONTHS_EN[m[1].toLowerCase()];
    const day = +m[2];
      const d = m[3] ? ymd(+m[3], month, day) : placeYear(month, day, today, mode);
    if (d && isYmd(d)) add({ date: d, text: m[0], index: m.index!, kind: 'absolute' }, m.index!, m.index! + m[0].length);
  }
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${monthRe}(?:,?\\s+(\\d{4}))?`, 'gi'))) {
    const month = MONTHS_EN[m[2].toLowerCase()];
    const day = +m[1];
    const d = m[3] ? ymd(+m[3], month, day) : placeYear(month, day, today, mode);
    if (d && isYmd(d)) add({ date: d, text: m[0], index: m.index!, kind: 'absolute' }, m.index!, m.index! + m[0].length);
  }

  // Arabic month names, "17 ديسمبر" or "ديسمبر 17".
  for (const m of text.matchAll(new RegExp(`(\\d{1,2})\\s+(${MONTH_AR_ALT})(?:\\s+(\\d{4}))?`, 'gu'))) {
    const month = MONTHS_AR.find(([re]) => re.test(m[2]))![1];
    const d = m[3] ? ymd(+m[3], month, +m[1]) : placeYear(month, +m[1], today, mode);
    if (d && isYmd(d)) add({ date: d, text: m[0], index: m.index!, kind: 'absolute' }, m.index!, m.index! + m[0].length);
  }
  for (const m of text.matchAll(new RegExp(`(${MONTH_AR_ALT})\\s+(\\d{1,2})(?!\\d)(?:\\s+(\\d{4}))?`, 'gu'))) {
    const month = MONTHS_AR.find(([re]) => re.test(m[1]))![1];
    const d = m[3] ? ymd(+m[3], month, +m[2]) : placeYear(month, +m[2], today, mode);
    if (d && isYmd(d)) add({ date: d, text: m[0], index: m.index!, kind: 'absolute' }, m.index!, m.index! + m[0].length);
  }

  // "the day after Christmas", "the day before Thanksgiving".
  for (const [re, id] of HOLIDAYS_EN) {
    // The holiday patterns carry their own word boundaries; strip them so the phrase can be wrapped.
    const inner = re.source.split('\\b').join('');
    const pattern = new RegExp(`\\b(?:the )?day (after|before) (?:${inner})\\b`, 'gi');
    for (const m of text.matchAll(pattern)) {
      const base = upcomingHoliday(id, today);
      add({ date: addDays(base, m[1].toLowerCase() === 'after' ? 1 : -1), text: m[0], index: m.index!, kind: 'holiday', holiday: id }, m.index!, m.index! + m[0].length);
    }
  }

  // Holidays.
  for (const [re, id] of HOLIDAYS_EN) {
    for (const m of text.matchAll(new RegExp(re.source, 'gi'))) {
      add({ date: upcomingHoliday(id, today), text: m[0], index: m.index!, kind: 'holiday', holiday: id }, m.index!, m.index! + m[0].length);
    }
  }
  for (const [re, id] of HOLIDAYS_AR) {
    for (const m of text.matchAll(new RegExp(re.source, 'gu'))) {
      add({ date: upcomingHoliday(id, today), text: m[0], index: m.index!, kind: 'holiday', holiday: id }, m.index!, m.index! + m[0].length);
    }
  }

  // "on the 28th" with no month: the next 28th, this month or the next. "the 2nd floor" is not a date.
  for (const m of text.matchAll(/\b(?:on\s+(?:the\s+)?|the\s+)(\d{1,2})(?:st|nd|rd|th)\b(?!\s+(?:floor|street|st|ave|avenue|time|grade|shift|place|week|day|ward|district|amendment|row|lot|mile))/gi)) {
    const day = +m[1];
    if (day < 1 || day > 31) continue;
    const { y, m: mo, d: td } = partsOf(today);
    const date = day >= td ? ymd(y, mo, day) : mo === 12 ? ymd(y + 1, 1, day) : ymd(y, mo + 1, day);
    if (!isYmd(date)) continue;
    const start = m.index! + m[0].indexOf(m[1]);
    add({ date, text: m[0].trim(), index: start, kind: 'absolute' }, m.index!, m.index! + m[0].length);
  }

  // "this weekend" is the coming Saturday and Sunday (today and tomorrow on a Saturday, just today on a
  // Sunday); "next weekend" is the one after. Both days are reported, from the same words.
  const weekend = (next: boolean, text: string, start: number, end: number) => {
    const wd = weekdayIndex(today);
    let sat = wd === 0 ? addDays(today, -1) : nextWeekday(today, 6);
    if (next) sat = addDays(sat, 7);
    const days = [sat, addDays(sat, 1)].filter((d) => compareYmd(d, today) >= 0);
    if (found.some((f) => overlaps(f, { start, end }))) return;
    for (const d of days) found.push({ date: d, text, index: start, kind: 'weekday', start, end });
  };
  for (const m of text.matchAll(/\b(?:(this|next|coming|the)\s+)?week-?end\b/gi)) {
    weekend(m[1]?.toLowerCase() === 'next', m[0], m.index!, m.index! + m[0].length);
  }
  for (const m of text.matchAll(/(?:عطلة\s+)?نهاية\s+(?:هذا\s+)?(?:الأسبوع|الاسبوع)(?:\s+(القادم|المقبل|الجاي))?|(?:ال)?ويك\s?[اإ]ند(?:\s+(القادم|المقبل|الجاي))?|(?:ال)?ويكند(?:\s+(القادم|المقبل|الجاي))?/gu)) {
    weekend(Boolean(m[1] || m[2] || m[3]), m[0], m.index!, m.index! + m[0].length);
  }

  // Relative words.
  const relEn: [RegExp, number][] = [
    [/\bday after tomorrow\b/gi, 2],
    [/\b(?:tomorrow|tmrw|tmr|tomorow|tommorow|tommorrow)\b/gi, 1],
    [/\b(?:today|tonight|this (?:morning|afternoon|evening))\b/gi, 0],
    [/\byesterday\b/gi, -1],
  ];
  for (const [re, n] of relEn) {
    for (const m of text.matchAll(re)) add({ date: addDays(today, n), text: m[0], index: m.index!, kind: 'relative' }, m.index!, m.index! + m[0].length);
  }
  const relAr: [RegExp, number][] = [
    [/بعد (?:غد|غدٍ|غدا|بكرة|بكره)/gu, 2],
    [/(?<![\p{L}])(?:غدا|غداً|غدًا|بكرة|بكره|بكرا|باچر|باجر|باكر)(?![\p{L}])/gu, 1],
    [/(?<![\p{L}])(?:اليوم|الليلة)(?![\p{L}])/gu, 0],
    [/(?<![\p{L}])(?:أمس|امس|البارحة)(?![\p{L}])/gu, -1],
  ];
  for (const [re, n] of relAr) {
    for (const m of text.matchAll(re)) add({ date: addDays(today, n), text: m[0], index: m.index!, kind: 'relative' }, m.index!, m.index! + m[0].length);
  }

  // Weekday names, skipped when they sit right before or after an explicit date.
  const nearExplicit = (start: number, end: number) =>
    found.some((f) => f.kind === 'absolute' && (Math.abs(f.start - end) <= 3 || Math.abs(start - f.end) <= 3));
  const resolveWeekday = (wd: number, qualifier: string | undefined) => {
    if (qualifier && /next|القادم|المقبل/i.test(qualifier)) {
      const coming = nextWeekday(addDays(today, 1), wd);
      return mondayOf(coming) === mondayOf(today) ? addDays(coming, 7) : coming;
    }
    return nextWeekday(today, wd);
  };
  for (const m of text.matchAll(/\b(this|next|coming|on)?\s*\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|(?:sun|mon|tues?|wed|thur?s?|fri|sat)\.)(?![a-z])/gi)) {
    const word = m[2].toLowerCase().replace('.', '');
    const wd = WEEKDAYS_EN[word];
    if (wd === undefined) continue;
    const start = m.index! + m[0].indexOf(m[2]);
    const end = start + m[2].length;
    if (nearExplicit(start, end)) continue;
    add({ date: resolveWeekday(wd, m[1]), text: m[0].trim(), index: start, kind: 'weekday' }, start, end);
  }
  // Bare abbreviations ("dpw hours sat", "open on fri?") count only where they cannot be an English word:
  // after "on", "this" or "next", or as the last word of the question, and never after "I" or "the".
  for (const m of text.matchAll(/(?:\b(this|next|coming|on)\s+)?\b(sun|mon|tues?|wed|thur?s?|fri|sat)\b(?![.\-\/'])/gi)) {
    const start = m.index! + m[0].length - m[2].length;
    const end = start + m[2].length;
    const atEnd = /^\s*[?!.]*\s*$/.test(text.slice(end));
    if (!m[1] && !atEnd) continue;
    // Not after "I" or "the" ("I sat", "the sun"), and not as the end of a range ("mon-fri").
    if (/\b(?:i|we|he|she|they|you|it|the|a)\s+$|[-–]\s*$/i.test(text.slice(0, start))) continue;
    if (nearExplicit(start, end)) continue;
    add({ date: resolveWeekday(WEEKDAYS_EN[m[2].toLowerCase()], m[1]), text: m[0].trim(), index: start, kind: 'weekday' }, start, end);
  }
  for (const m of text.matchAll(new RegExp(`(?:يوم\\s+)?(${WEEKDAY_AR_ALT})(?:\\s+(القادم|المقبل))?(?![\\p{L}])`, 'gu'))) {
    const wd = WEEKDAYS_AR.find(([re]) => re.test(m[1]))![1];
    const start = m.index!;
    const end = start + m[0].length;
    if (nearExplicit(start, end)) continue;
    add({ date: resolveWeekday(wd, m[2]), text: m[0], index: start, kind: 'weekday' }, start, end);
  }

  return found.sort((a, b) => a.start - b.start).map(({ start: _s, end: _e, ...m }) => m);
}

/** "this week" and "next week", in English and Arabic. */
export function findWeeks(rawText: string, today: string): WeekMention[] {
  const text = normalizeDigits(rawText);
  const out: WeekMention[] = [];
  for (const m of text.matchAll(/\b(this|next|coming)\s+week\b/gi)) {
    const which = m[1].toLowerCase() === 'this' ? 'this' : 'next';
    out.push({ which, monday: which === 'this' ? mondayOf(today) : addDays(mondayOf(today), 7), text: m[0], index: m.index! });
  }
  for (const m of text.matchAll(/(?:هذا|هذه)\s+(?:الأسبوع|الاسبوع)|(?:الأسبوع|الاسبوع)\s+(?:الحالي|الجاري)/gu)) {
    out.push({ which: 'this', monday: mondayOf(today), text: m[0], index: m.index! });
  }
  for (const m of text.matchAll(/(?:الأسبوع|الاسبوع)\s+(?:القادم|المقبل|الجاي)/gu)) {
    out.push({ which: 'next', monday: addDays(mondayOf(today), 7), text: m[0], index: m.index! });
  }
  return out.sort((a, b) => a.index - b.index);
}

/** For tests and callers that need a specific year's holiday. */
export { holidayDate };
