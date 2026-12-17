import { describe, expect, it } from 'vitest';
import { findDates, findWeeks } from '../src/nlu/dates';
import { holidayDate, mondayOf, nextWeekday, weekdayName } from '../src/core/time';

// Wednesday, 16 December 2026, the day askSterling was tested.
const TODAY = '2026-12-16';
const first = (s: string) => findDates(s, TODAY)[0]?.date;

describe('dates in questions', () => {
  it('reads relative words', () => {
    expect(first('Is City Hall open tomorrow?')).toBe('2026-12-17');
    expect(first('is the library open today')).toBe('2026-12-16');
    expect(first('what about the day after tomorrow')).toBe('2026-12-18');
  });

  it('reads weekdays as the next one, and "next" as the following week', () => {
    expect(first('Is City Hall open Thursday?')).toBe('2026-12-17');
    expect(first('open on Wednesday?')).toBe('2026-12-16');
    expect(first('next Thursday')).toBe('2026-12-24');
    expect(first('next Monday')).toBe('2026-12-21');
  });

  it('reads month and day in several spellings', () => {
    expect(first('Dec 17')).toBe('2026-12-17');
    expect(first('on December 17th')).toBe('2026-12-17');
    expect(first('17 December')).toBe('2026-12-17');
    expect(first('12/17')).toBe('2026-12-17');
    expect(first('2027-01-02')).toBe('2027-01-02');
    expect(first('Jan. 2')).toBe('2027-01-02');
  });

  it('keeps a weekday that is part of an explicit date with that date', () => {
    const d = findDates('closed on Thursday, Dec. 17 for a staff in-service day', TODAY, { mode: 'notice' });
    expect(d.map((x) => x.date)).toEqual(['2026-12-17']);
  });

  it('reads holidays as the next occurrence', () => {
    expect(first('Does Christmas change my trash day?')).toBe('2026-12-25');
    expect(first("what about New Year's?")).toBe('2027-01-01');
    expect(first('Christmas Eve hours')).toBe('2026-12-24');
    expect(first('thanksgiving')).toBe('2027-11-25');
    expect(first('Memorial Day')).toBe('2027-05-31');
  });

  it('reads Arabic dates, including Arabic-Indic digits', () => {
    expect(first('هل مبنى البلدية مفتوح غدًا؟')).toBe('2026-12-17');
    expect(first('هل المكتبة مفتوحة يوم الخميس؟')).toBe('2026-12-17');
    expect(first('في 17 ديسمبر')).toBe('2026-12-17');
    expect(first('في ١٧ ديسمبر')).toBe('2026-12-17');
    expect(first('هل يتغير يوم جمع القمامة في عيد الميلاد؟')).toBe('2026-12-25');
    expect(first('الخميس القادم')).toBe('2026-12-24');
  });

  it('does not read street names or plurals as dates', () => {
    expect(findDates('12345 16 1/2 Mile Road', TODAY)).toEqual([]);
    expect(findDates('City Hall is open Thursdays', TODAY)).toEqual([]);
  });

  it('reads weeks', () => {
    expect(findWeeks('what day is pickup this week', TODAY)[0].monday).toBe('2026-12-14');
    expect(findWeeks('and next week?', TODAY)[0].monday).toBe('2026-12-21');
    expect(findWeeks('هذا الأسبوع', TODAY)[0].monday).toBe('2026-12-14');
  });
});

describe('calendar helpers', () => {
  it('computes US holidays', () => {
    expect(holidayDate('thanksgiving', 2026)).toBe('2026-11-26');
    expect(holidayDate('memorial-day', 2027)).toBe('2027-05-31');
    expect(holidayDate('labor-day', 2027)).toBe('2027-09-06');
    expect(holidayDate('mlk-day', 2027)).toBe('2027-01-18');
  });

  it('handles weeks and weekdays', () => {
    expect(weekdayName('2026-12-17')).toBe('Thursday');
    expect(mondayOf('2026-12-20')).toBe('2026-12-14');
    expect(mondayOf('2026-12-21')).toBe('2026-12-21');
    expect(nextWeekday('2026-12-16', 5)).toBe('2026-12-18');
  });
});

describe('more date forms', () => {
  it('reads "the day after Christmas" and Iraqi "باچر"', () => {
    expect(first('Is the community center open the day after christmas')).toBe('2026-12-26');
    expect(first('open the day before Thanksgiving?')).toBe('2027-11-24');
    expect(first('مركز كبار السن فاتح باچر؟')).toBe('2026-12-17');
  });
});

describe('forms found by the second blind set', () => {
  it('reads a bare ordinal day as the next such day', () => {
    expect(first('Is the court open on the 28th?')).toBe('2026-12-28');
    expect(first('open on the 3rd?')).toBe('2027-01-03');
    expect(findDates('meet me on the 2nd floor', TODAY)).toHaveLength(0);
  });

  it('reads day-first numeric dates where they can only be day first, and in Arabic', () => {
    expect(first('هل توجد إغلاقات يوم ٣١/١٢؟')).toBe('2026-12-31');
    expect(first('هل المكتبة مفتوحة يوم 3/1؟')).toBe('2027-01-03');
    expect(first('Is City Hall open 12/31?')).toBe('2026-12-31');
    expect(first('Is City Hall open 31/12?')).toBe('2026-12-31');
  });

  it('reads bare weekday abbreviations only where they cannot be words', () => {
    expect(first('dpw hours sat')).toBe('2026-12-19');
    expect(first('is the library open on fri?')).toBe('2026-12-18');
    expect(findDates('I sat in the lobby for an hour', TODAY)).toHaveLength(0);
    expect(findDates('hours mon-fri', TODAY)).toHaveLength(0);
  });
});

describe('weekends', () => {
  it('reads this weekend and next weekend as both days', () => {
    // TODAY is Wednesday 16 December 2026.
    expect(findDates('Is the library open this weekend?', TODAY).map((d) => d.date)).toEqual(['2026-12-19', '2026-12-20']);
    expect(findDates('open next weekend?', TODAY).map((d) => d.date)).toEqual(['2026-12-26', '2026-12-27']);
    expect(findDates('هل المكتبة مفتوحة نهاية الأسبوع؟', TODAY).map((d) => d.date)).toEqual(['2026-12-19', '2026-12-20']);
    expect(findDates('is it open this weekend', '2026-12-20').map((d) => d.date)).toEqual(['2026-12-20']);
  });
});
