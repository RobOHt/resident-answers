import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractNotice, findTime, htmlToText, noticeFromSplash, splitSentences } from '../src/core/notices';

const splash = JSON.parse(readFileSync(new URL('./fixtures/splash-2026-12-16.json', import.meta.url), 'utf8'));

describe('the real Building Closures notice of 16 December 2026', () => {
  const n = noticeFromSplash(splash, 'https://www.sterlingheights.gov/', '2026-12-16')!;

  it('keeps the title, text and display window', () => {
    expect(n.title).toBe('Building Closures');
    expect(n.text).toContain('City buildings will be closed on Thursday, Dec. 17 for a staff in-service day.');
    expect(n.displayFrom).toBe('2026-12-16T08:00');
    expect(n.displayUntil).toBe('2026-12-17T20:00');
    expect(n.dates).toEqual(['2026-12-17', '2026-12-18']);
  });

  it('closes all eight buildings the notice lists on 17 December', () => {
    const closed = n.effects.filter((e) => e.date === '2026-12-17' && e.kind === 'closed').map((e) => e.facility);
    expect(closed.sort()).toEqual(
      ['athletic-hub', 'city-hall', 'community-center', 'conservatory', 'dpw', 'library', 'nature-center', 'senior-center'].sort(),
    );
  });

  it('opens three of them for evening activities at 5 p.m.', () => {
    const evening = n.effects.filter((e) => e.kind === 'opens_at');
    expect(evening.map((e) => e.facility).sort()).toEqual(['athletic-hub', 'community-center', 'senior-center']);
    expect(evening.every((e) => e.time === '17:00' && e.date === '2026-12-17')).toBe(true);
  });

  it('quotes the sentence behind each effect', () => {
    const cityHall = n.effects.find((e) => e.facility === 'city-hall' && e.date === '2026-12-17')!;
    expect(cityHall.sentence).toBe('City buildings will be closed on Thursday, Dec. 17 for a staff in-service day.');
  });
});

describe('other notice wordings', () => {
  it('closes city offices on both days of a two day holiday', () => {
    const { effects } = extractNotice(
      'Holiday Closures',
      'City offices will be closed Thursday, Dec. 24 and Friday, Dec. 25 in observance of the Christmas holiday.',
      '2026-12-10',
    );
    const cityHall = effects.filter((e) => e.facility === 'city-hall' && e.kind === 'closed').map((e) => e.date);
    expect(cityHall).toEqual(['2026-12-24', '2026-12-25']);
  });

  it('expands a range', () => {
    const { effects } = extractNotice('Nature Center', 'The Nature Center will be closed Dec. 24 through Jan. 1.', '2026-12-10');
    const days = effects.filter((e) => e.facility === 'nature-center' && e.kind === 'closed').map((e) => e.date);
    expect(days).toEqual(['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01']);
  });

  it('expands a short range written with a hyphen', () => {
    const { effects } = extractNotice('Library', 'The Library is closed Dec. 24-26.', '2026-12-10');
    expect(effects.filter((e) => e.facility === 'library').map((e) => e.date)).toEqual(['2026-12-24', '2026-12-25', '2026-12-26']);
  });

  it('reads an early closing time', () => {
    const { effects } = extractNotice('Library', 'The Library will close at 3 p.m. on Wednesday, Dec. 31.', '2026-12-10');
    expect(effects).toEqual([
      expect.objectContaining({ facility: 'library', date: '2026-12-31', kind: 'closes_at', time: '15:00' }),
    ]);
  });

  it('ignores news with no date', () => {
    const { effects } = extractNotice('Library', 'The Library is closed for maintenance.', '2026-12-10');
    expect(effects).toEqual([]);
  });
});

describe('text helpers', () => {
  it('splits sentences without breaking on abbreviations', () => {
    expect(splitSentences('Closed on Thursday, Dec. 17 at 5 p.m. Normal hours resume Friday.')).toEqual([
      'Closed on Thursday, Dec. 17 at 5 p.m.',
      'Normal hours resume Friday.',
    ]);
    expect(splitSentences('Opens at 9 a.m. Monday through Friday.')).toEqual(['Opens at 9 a.m. Monday through Friday.']);
  });

  it('reads times', () => {
    expect(findTime('at 5 p.m.')).toBe('17:00');
    expect(findTime('from 8:30 a.m.')).toBe('08:30');
    expect(findTime('closes at noon')).toBe('12:00');
    expect(findTime('12 p.m.')).toBe('12:00');
    expect(findTime('12 a.m.')).toBe('00:00');
  });

  it('turns HTML into text', () => {
    expect(htmlToText('<p>New Year&apos;s Day</p><p>A &amp; B</p>')).toBe("New Year's Day\nA & B");
  });
});
