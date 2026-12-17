/**
 * Trash day for an address and the date pickup actually happens in a given week, after this year's holiday delays.
 */
import { addDays, compareYmd, dayInWeek, mondayOf, WEEKDAYS, weekdayIndex } from './time';
import type { GeoJsonGeometry, RefuseDelay, RefuseFile, TrashDistrictsFile } from './types';

// ---------------------------------------------------------------------------------------------------------
// Point in polygon (ray casting). Coordinates are [lon, lat]. Holes are handled by the even-odd rule per ring.

function inRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const crosses = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

function inPolygon(lon: number, lat: number, rings: number[][][]): boolean {
  if (!rings.length || !inRing(lon, lat, rings[0])) return false;
  for (let k = 1; k < rings.length; k++) if (inRing(lon, lat, rings[k])) return false;
  return true;
}

export function pointInGeometry(lon: number, lat: number, g: GeoJsonGeometry | null): boolean {
  if (!g) return false;
  if (g.type === 'Polygon') return inPolygon(lon, lat, g.coordinates);
  return g.coordinates.some((p) => inPolygon(lon, lat, p));
}

// ---------------------------------------------------------------------------------------------------------

/** Reads a weekday out of a district attribute such as "Monday", "MON" or "Tuesday Pickup". */
export function parseWeekday(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const v = value.toLowerCase();
  const table: [RegExp, number][] = [
    [/\bmon/, 1],
    [/\btue/, 2],
    [/\bwed/, 3],
    [/\bthu/, 4],
    [/\bfri/, 5],
    [/\bsat/, 6],
    [/\bsun/, 0],
  ];
  for (const [re, d] of table) if (re.test(v)) return d;
  return null;
}

export interface RouteLookup {
  weekday: number;
  weekdayName: string;
  attributes: Record<string, unknown>;
}

export function routeDayAt(lon: number, lat: number, districts: TrashDistrictsFile): RouteLookup | null {
  for (const f of districts.geojson.features) {
    if (!pointInGeometry(lon, lat, f.geometry)) continue;
    const wd = parseWeekday(f.properties[districts.dayField]);
    if (wd === null) continue;
    return { weekday: wd, weekdayName: WEEKDAYS[wd], attributes: f.properties };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------
// Holiday delays, as the city writes them: "one day delay Friday only", "Thursday & Friday only", "all week".

export function parseDelayRule(rule: string): { affectedWeekdays: number[]; shiftDays: number } | null {
  const r = rule.toLowerCase();
  const shift = /\btwo[- ]day\b|\b2[- ]day\b/.test(r) ? 2 : /\bone[- ]day\b|\b1[- ]day\b|\bdelay\b/.test(r) ? 1 : 0;
  if (!shift) return null;
  if (/\ball week\b|\bentire week\b|\brest of the week\b/.test(r)) return { affectedWeekdays: [1, 2, 3, 4, 5], shiftDays: shift };
  const days: number[] = [];
  const names: [RegExp, number][] = [
    [/\bmonday\b/, 1],
    [/\btuesday\b/, 2],
    [/\bwednesday\b/, 3],
    [/\bthursday\b/, 4],
    [/\bfriday\b/, 5],
  ];
  for (const [re, d] of names) if (re.test(r)) days.push(d);
  return days.length ? { affectedWeekdays: days, shiftDays: shift } : null;
}

export interface PickupResult {
  routeWeekday: number;
  /** The date the truck comes, after any delay. */
  date: string;
  /** The regular date in that week, before any delay. */
  regularDate: string;
  delay?: RefuseDelay;
}

/** Pickup in the Monday to Sunday week that starts on `monday`. */
export function pickupInWeek(routeWeekday: number, monday: string, delays: RefuseDelay[]): PickupResult {
  const regularDate = dayInWeek(monday, routeWeekday);
  const delay = delays.find((d) => mondayOf(d.date) === monday && d.affectedWeekdays.includes(routeWeekday));
  return {
    routeWeekday,
    regularDate,
    date: delay ? addDays(regularDate, delay.shiftDays) : regularDate,
    delay,
  };
}

/** The next pickup on or after a date. */
export function nextPickup(routeWeekday: number, onOrAfter: string, delays: RefuseDelay[]): PickupResult {
  const monday = mondayOf(onOrAfter);
  const thisWeek = pickupInWeek(routeWeekday, monday, delays);
  if (compareYmd(thisWeek.date, onOrAfter) >= 0) return thisWeek;
  return pickupInWeek(routeWeekday, addDays(monday, 7), delays);
}

/** What a holiday does to one route: the delay entry for that holiday, if the city lists it, and the effect. */
export function holidayEffect(
  routeWeekday: number,
  holidayDate: string,
  refuse: RefuseFile,
): { listed: boolean; delay?: RefuseDelay; pickup: PickupResult } {
  const delay = refuse.delays.find((d) => d.date === holidayDate);
  const pickup = pickupInWeek(routeWeekday, mondayOf(holidayDate), refuse.delays);
  return { listed: Boolean(delay), delay, pickup };
}

export function weekdayOfDate(date: string): number {
  return weekdayIndex(date);
}
