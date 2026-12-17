import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { holidayEffect, nextPickup, parseDelayRule, pickupInWeek, pointInGeometry, routeDayAt } from '../src/core/refuse';
import type { RefuseFile, TrashDistrictsFile } from '../src/core/types';
import { parseDelayLine, parseRefusePage } from '../src/refresh/fetch-refuse';

const html = readFileSync(new URL('./fixtures/refuse-collection-2026-12-16.html', import.meta.url), 'utf8');
const { delays, rules } = parseRefusePage(html, '2026-12-16');
const refuse: RefuseFile = { city: 'sterling-heights', checkedAt: '2026-12-16T19:00:00Z', url: 'x', ok: true, delays, rules: rules.map((t) => ({ text: t, url: 'x' })) };

describe("the city's 2026/27 refuse delay list", () => {
  it('parses all five delays verbatim', () => {
    expect(delays.map((d) => [d.holiday, d.date, d.ruleVerbatim])).toEqual([
      ['Thanksgiving Day', '2026-11-26', 'one day delay Thursday & Friday only'],
      ['Christmas Day', '2026-12-25', 'one day delay Friday only'],
      ["New Year's Day", '2027-01-01', 'one day delay Friday only'],
      ['Memorial Day', '2027-05-31', 'one day delay all week'],
      ['Labor Day', '2027-09-06', 'one day delay all week'],
    ]);
  });

  it('reads which collection days move', () => {
    expect(delays.find((d) => d.holiday === 'Christmas Day')!.affectedWeekdays).toEqual([5]);
    expect(delays.find((d) => d.holiday === 'Thanksgiving Day')!.affectedWeekdays).toEqual([4, 5]);
    expect(delays.find((d) => d.holiday === 'Memorial Day')!.affectedWeekdays).toEqual([1, 2, 3, 4, 5]);
  });

  it('keeps the curbside rules', () => {
    expect(rules.some((r) => r.includes('earlier than 1 p.m. the day before collection'))).toBe(true);
    expect(rules.some((r) => r.includes('out by 7 a.m.'))).toBe(true);
  });
});

describe('pickup dates', () => {
  it('moves only Friday routes in Christmas week 2026', () => {
    expect(pickupInWeek(5, '2026-12-21', delays).date).toBe('2026-12-26');
    expect(pickupInWeek(3, '2026-12-21', delays).date).toBe('2026-12-23');
    expect(pickupInWeek(4, '2026-12-21', delays).date).toBe('2026-12-24');
  });

  it('answers the question askSterling got wrong: a Wednesday route is not delayed by Christmas 2026', () => {
    const e = holidayEffect(3, '2026-12-25', refuse);
    expect(e.listed).toBe(true);
    expect(e.pickup.delay).toBeUndefined();
    expect(e.pickup.date).toBe('2026-12-23');
  });

  it('moves Thursday and Friday routes in Thanksgiving week 2026', () => {
    expect(pickupInWeek(4, '2026-11-23', delays).date).toBe('2026-11-27');
    expect(pickupInWeek(5, '2026-11-23', delays).date).toBe('2026-11-28');
    expect(pickupInWeek(2, '2026-11-23', delays).date).toBe('2026-11-24');
  });

  it('moves every route in Memorial Day week 2027', () => {
    expect(pickupInWeek(1, '2027-05-31', delays).date).toBe('2027-06-01');
    expect(pickupInWeek(5, '2027-05-31', delays).date).toBe('2027-06-05');
  });

  it('finds the next pickup on or after a date', () => {
    expect(nextPickup(3, '2026-12-16', delays).date).toBe('2026-12-16');
    expect(nextPickup(2, '2026-12-16', delays).date).toBe('2026-12-22');
    expect(nextPickup(5, '2026-12-19', delays).date).toBe('2026-12-26');
  });

  it('parses delay rules in other wordings', () => {
    expect(parseDelayRule('one day delay all week')).toEqual({ affectedWeekdays: [1, 2, 3, 4, 5], shiftDays: 1 });
    expect(parseDelayRule('no delay')).toBeNull();
    expect(parseDelayLine('Christmas Day - Friday, Dec. 25, 2026, one day delay Friday only', '2026-12-16')?.date).toBe('2026-12-25');
  });
});

describe('point in polygon', () => {
  const square = (x0: number, y0: number, x1: number, y1: number) => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
    [x0, y0],
  ];
  it('handles polygons, holes and multipolygons', () => {
    const poly = { type: 'Polygon' as const, coordinates: [square(0, 0, 10, 10), square(4, 4, 6, 6)] };
    expect(pointInGeometry(1, 1, poly)).toBe(true);
    expect(pointInGeometry(5, 5, poly)).toBe(false);
    expect(pointInGeometry(11, 5, poly)).toBe(false);
    const multi = { type: 'MultiPolygon' as const, coordinates: [[square(0, 0, 1, 1)], [square(5, 5, 6, 6)]] };
    expect(pointInGeometry(5.5, 5.5, multi)).toBe(true);
  });

  it('finds the route day of a district', () => {
    const districts: TrashDistrictsFile = {
      city: 'x',
      snapshotAt: '2026-12-16T00:00:00Z',
      url: 'x',
      dayField: 'PICKUP_DAY',
      featureCount: 2,
      geojson: {
        type: 'FeatureCollection',
        features: [
          { type: 'Feature', properties: { PICKUP_DAY: 'Monday' }, geometry: { type: 'Polygon', coordinates: [square(0, 0, 1, 1)] } },
          { type: 'Feature', properties: { PICKUP_DAY: 'WEDNESDAY' }, geometry: { type: 'Polygon', coordinates: [square(1, 0, 2, 1)] } },
        ],
      },
    };
    expect(routeDayAt(1.5, 0.5, districts)?.weekday).toBe(3);
    expect(routeDayAt(3, 3, districts)).toBeNull();
  });
});
