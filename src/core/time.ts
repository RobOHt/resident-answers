/**
 * Calendar dates are plain "YYYY-MM-DD" strings in the city's time zone. Arithmetic on them is done in UTC,
 * where every day is 24 hours long, so daylight saving changes can never shift a date.
 */

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

const pad = (n: number) => String(n).padStart(2, '0');

export function isYmd(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export function ymd(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function partsOf(date: string): { y: number; m: number; d: number } {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m, d };
}

/** Today's date in a time zone, for example "2026-12-16" in America/Detroit. */
export function ymdInZone(at: Date, timeZone: string): string {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  return f.format(at);
}

/** Wall clock time in a time zone as "HH:MM", 24 hour. */
export function timeInZone(at: Date, timeZone: string): string {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return f.format(at);
}

function toUtc(date: string): Date {
  const { y, m, d } = partsOf(date);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(t: Date): string {
  return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function addDays(date: string, n: number): string {
  const t = toUtc(date);
  t.setUTCDate(t.getUTCDate() + n);
  return fromUtc(t);
}

/** Whole days from a to b (positive when b is later). */
export function diffDays(a: string, b: string): number {
  return Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / 86_400_000);
}

/** 0 is Sunday and 6 is Saturday. */
export function weekdayIndex(date: string): number {
  return toUtc(date).getUTCDay();
}

export function weekdayName(date: string): Weekday {
  return WEEKDAYS[weekdayIndex(date)];
}

/** The Monday of the Monday to Sunday week that contains the date. */
export function mondayOf(date: string): string {
  const w = weekdayIndex(date);
  return addDays(date, w === 0 ? -6 : 1 - w);
}

/** The date of a weekday (0 to 6) inside the Monday to Sunday week that starts on `monday`. */
export function dayInWeek(monday: string, weekday: number): string {
  return addDays(monday, weekday === 0 ? 6 : weekday - 1);
}

/** The first date on or after `from` that falls on the weekday. */
export function nextWeekday(from: string, weekday: number): string {
  const delta = (weekday - weekdayIndex(from) + 7) % 7;
  return addDays(from, delta);
}

export function compareYmd(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** "Thursday, December 17, 2026" or the Arabic equivalent with Latin digits, which Sterling Heights' Arabic documents use. */
export function formatLongDate(date: string, lang: 'en' | 'ar' = 'en'): string {
  const locale = lang === 'ar' ? 'ar-u-nu-latn' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(toUtc(date));
}

export function formatShortDate(date: string, lang: 'en' | 'ar' = 'en'): string {
  const locale = lang === 'ar' ? 'ar-u-nu-latn' : 'en-US';
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(
    toUtc(date),
  );
}

/** "5:00 p.m." style for a "HH:MM" time. */
export function formatClock(hhmm: string, lang: 'en' | 'ar' = 'en'): string {
  const [h, m] = hhmm.split(':').map(Number);
  if (lang === 'ar') {
    const suffix = h < 12 ? 'صباحًا' : 'مساءً';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${pad(m)} ${suffix}`;
  }
  const suffix = h < 12 ? 'a.m.' : 'p.m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${pad(m)} ${suffix}`;
}

/** Format an ISO timestamp as a local "Dec 16, 7:02 PM" style string in the city's zone. */
/** "Dec 17, 9:09 AM". A date with no time (hand-collected pages carry only the day) shows as "Dec 16". */
export function formatCheckedAt(iso: string, timeZone: string, lang: 'en' | 'ar' = 'en'): string {
  const locale = lang === 'ar' ? 'ar-u-nu-latn' : 'en-US';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(`${iso}T12:00:00Z`));
  }
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

// ---------------------------------------------------------------------------------------------------------
// United States holidays that change city services.

export type HolidayId =
  | 'new-years-day'
  | 'mlk-day'
  | 'presidents-day'
  | 'memorial-day'
  | 'juneteenth'
  | 'independence-day'
  | 'labor-day'
  | 'veterans-day'
  | 'thanksgiving'
  | 'day-after-thanksgiving'
  | 'christmas-eve'
  | 'christmas'
  | 'new-years-eve';

export const HOLIDAY_NAMES: Record<HolidayId, { en: string; ar: string }> = {
  'new-years-day': { en: "New Year's Day", ar: 'رأس السنة الميلادية' },
  'mlk-day': { en: 'Martin Luther King Jr. Day', ar: 'يوم مارتن لوثر كينغ' },
  'presidents-day': { en: "Presidents' Day", ar: 'يوم الرؤساء' },
  'memorial-day': { en: 'Memorial Day', ar: 'يوم الذكرى' },
  juneteenth: { en: 'Juneteenth', ar: 'جونتينث' },
  'independence-day': { en: 'Independence Day', ar: 'عيد الاستقلال' },
  'labor-day': { en: 'Labor Day', ar: 'عيد العمال' },
  'veterans-day': { en: 'Veterans Day', ar: 'يوم المحاربين القدامى' },
  thanksgiving: { en: 'Thanksgiving Day', ar: 'عيد الشكر' },
  'day-after-thanksgiving': { en: 'the day after Thanksgiving', ar: 'اليوم التالي لعيد الشكر' },
  'christmas-eve': { en: 'Christmas Eve', ar: 'ليلة عيد الميلاد' },
  christmas: { en: 'Christmas Day', ar: 'عيد الميلاد' },
  'new-years-eve': { en: "New Year's Eve", ar: 'ليلة رأس السنة' },
};

/** The nth (1 based) weekday of a month, or the last one when n is -1. */
function nthWeekday(year: number, month: number, weekday: number, n: number): string {
  if (n > 0) {
    const first = ymd(year, month, 1);
    return addDays(nextWeekday(first, weekday), 7 * (n - 1));
  }
  const nextMonthFirst = month === 12 ? ymd(year + 1, 1, 1) : ymd(year, month + 1, 1);
  const last = addDays(nextMonthFirst, -1);
  const back = (weekdayIndex(last) - weekday + 7) % 7;
  return addDays(last, -back);
}

export function holidayDate(id: HolidayId, year: number): string {
  switch (id) {
    case 'new-years-day':
      return ymd(year, 1, 1);
    case 'mlk-day':
      return nthWeekday(year, 1, 1, 3);
    case 'presidents-day':
      return nthWeekday(year, 2, 1, 3);
    case 'memorial-day':
      return nthWeekday(year, 5, 1, -1);
    case 'juneteenth':
      return ymd(year, 6, 19);
    case 'independence-day':
      return ymd(year, 7, 4);
    case 'labor-day':
      return nthWeekday(year, 9, 1, 1);
    case 'veterans-day':
      return ymd(year, 11, 11);
    case 'thanksgiving':
      return nthWeekday(year, 11, 4, 4);
    case 'day-after-thanksgiving':
      return addDays(nthWeekday(year, 11, 4, 4), 1);
    case 'christmas-eve':
      return ymd(year, 12, 24);
    case 'christmas':
      return ymd(year, 12, 25);
    case 'new-years-eve':
      return ymd(year, 12, 31);
  }
}

/**
 * The occurrence a resident most likely means: the next one, counting a holiday from the last two days as
 * still current (someone asking on December 26 about Christmas means the one that just happened).
 */
export function upcomingHoliday(id: HolidayId, today: string): string {
  const { y } = partsOf(today);
  const thisYear = holidayDate(id, y);
  if (diffDays(today, thisYear) >= -2) return thisYear;
  return holidayDate(id, y + 1);
}
