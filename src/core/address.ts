/**
 * Finds a street address inside a question and matches it to a parcel.
 * A number only counts as a house number when the words after it name a real Sterling Heights street,
 * which is what keeps "Dec 17" or "2026" from being read as an address.
 */
import { normalizeDigits } from '../nlu/dates';
import { arcgisQuery, FetchLike, sqlString } from './arcgis';
import type { ParcelMatch } from './types';

const SUFFIXES = new Set([
  'ROAD', 'RD', 'DRIVE', 'DR', 'STREET', 'ST', 'AVENUE', 'AVE', 'AV', 'COURT', 'CT', 'LANE', 'LN', 'BOULEVARD', 'BLVD',
  'CIRCLE', 'CIR', 'WAY', 'WY', 'TRAIL', 'TRL', 'PLACE', 'PL', 'PARKWAY', 'PKWY', 'HIGHWAY', 'HWY', 'TERRACE', 'TER',
  'CRESCENT', 'CRES',
]);
const DIRECTIONS = new Set(['N', 'S', 'E', 'W', 'NORTH', 'SOUTH', 'EAST', 'WEST']);

export interface AddressMention {
  number: number;
  street: string;
  /** The words as the resident typed them. */
  text: string;
  index: number;
  /** True when the street matched the city's list only after allowing one typo. */
  fuzzy: boolean;
}

function tokenize(s: string): { word: string; start: number; end: number }[] {
  const out: { word: string; start: number; end: number }[] = [];
  for (const m of s.matchAll(/[A-Za-z0-9½']+/g)) {
    out.push({ word: m[0].toUpperCase().replace(/'/g, '').replace('½', 'HALF'), start: m.index!, end: m.index! + m[0].length });
  }
  return out;
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/** Street name index for fast lookups: exact names, and names by first word for typo matching. */
export class StreetIndex {
  private exact: Set<string>;
  private byFirst = new Map<string, string[]>();
  readonly maxWords: number;

  constructor(streets: string[]) {
    const clean = streets.filter(Boolean).map((s) => s.toUpperCase().trim());
    this.exact = new Set(clean);
    this.maxWords = Math.max(1, ...clean.map((s) => s.split(/\s+/).length));
    for (const s of clean) {
      const first = s.split(/\s+/)[0];
      if (!this.byFirst.has(first)) this.byFirst.set(first, []);
      this.byFirst.get(first)!.push(s);
    }
  }

  has(name: string): boolean {
    return this.exact.has(name);
  }

  /** Exact name first; otherwise a single unambiguous name within one edit, for names of five letters or more. */
  match(name: string): { street: string; fuzzy: boolean } | null {
    if (this.exact.has(name)) return { street: name, fuzzy: false };
    if (name.replace(/\s/g, '').length < 5) return null;
    const candidates = [...this.exact].filter((s) => s.split(/\s+/).length === name.split(/\s+/).length && editDistanceAtMostOne(s, name));
    return candidates.length === 1 ? { street: candidates[0], fuzzy: true } : null;
  }

  get size(): number {
    return this.exact.size;
  }
}

/** The first "number + real street" in the text, or null. */
export function findAddress(rawText: string, streets: StreetIndex): AddressMention | null {
  const text = normalizeDigits(rawText).replace(/(\d+)\s+1\/2\b/g, (_m, n) => `${n} ½`);
  const tokens = tokenize(text);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!/^\d{1,6}$/.test(t.word)) continue;
    const number = +t.word;
    if (number === 0) continue;
    // Words after the number, skipping one leading direction such as "N".
    let j = i + 1;
    if (j < tokens.length && DIRECTIONS.has(tokens[j].word) && j + 1 < tokens.length) j++;
    for (let len = Math.min(streets.maxWords, tokens.length - j); len >= 1; len--) {
      const words = tokens.slice(j, j + len);
      if (words.some((w) => SUFFIXES.has(w.word) && w !== words[words.length - 1])) continue;
      const full = words.map((w) => w.word).join(' ');
      // A trailing suffix usually belongs to the street type, not the name ("Utica Road" is UTICA),
      // but a few names end in a suffix word, so both readings are tried.
      const stripped = len > 1 && SUFFIXES.has(words[len - 1].word) ? words.slice(0, -1).map((w) => w.word).join(' ') : null;
      const hit = (stripped && streets.has(stripped) ? streets.match(stripped) : null) ?? streets.match(full) ?? (stripped ? streets.match(stripped) : null);
      if (!hit) continue;
      let end = words[len - 1].end;
      const after = tokens[j + len];
      if (after && SUFFIXES.has(after.word)) end = after.end;
      return { number, street: hit.street, text: text.slice(t.start, end), index: t.start, fuzzy: hit.fuzzy };
    }
  }
  return null;
}

/** Parses an address typed into the address box, where the whole input is the address. */
export function parseAddressInput(input: string, streets: StreetIndex): AddressMention | null {
  return findAddress(input, streets);
}

export function titleCaseStreet(street: string): string {
  return street
    .toLowerCase()
    .replace(/\bhalf\b/g, '½')
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/** Looks the address up in the city's parcel layer. Owner fields are never requested. */
export async function lookupParcels(
  fetchImpl: FetchLike,
  parcelsUrl: string,
  fields: string[],
  address: { number: number; street: string },
): Promise<ParcelMatch[]> {
  const where = `property_address_number = ${Math.trunc(address.number)} AND property_address_street = ${sqlString(address.street)}`;
  const { features } = await arcgisQuery(fetchImpl, parcelsUrl, {
    where,
    outFields: fields.join(','),
    returnGeometry: 'false',
    returnCentroid: 'true',
    outSR: '4326',
    resultRecordCount: '20',
  });
  const out: ParcelMatch[] = [];
  const seen = new Set<string>();
  for (const f of features) {
    const a = f.attributes;
    const id = String(a.parcel_id ?? '');
    if (!id || id === '-99' || seen.has(id)) continue;
    seen.add(id);
    const unit = String(a.unitorapt ?? '').trim();
    out.push({
      parcelId: id,
      address: `${String(a.address ?? a.property_address_combined ?? '')}${unit ? ` Unit ${unit}` : ''}`.trim(),
      zoning: (a.zoning_primary as string) || null,
      use: (a.parc_use_d as string) || null,
      acreage: typeof a.total_acreage === 'number' ? a.total_acreage : null,
      frontageFt: typeof a.frontage === 'number' && a.frontage > 0 ? a.frontage : null,
      lon: f.centroid?.x ?? null,
      lat: f.centroid?.y ?? null,
    });
  }
  return out;
}
