/**
 * The tools a resident assistant calls. The web page and the MCP server share this file, so a model in
 * GovAI would get exactly the answers the demo shows. Every tool only reads public data.
 */
import type { CityConfig } from '../city/sterling-heights';
import { findDates } from '../nlu/dates';
import { findAddress, lookupParcels, StreetIndex, titleCaseStreet, type AddressMention } from './address';
import { arcgisQuery, sqlString, type FetchLike } from './arcgis';
import { facilityStatus, findFacilities, lexiconEntry, type FacilityStatus } from './facilities';
import { holidayEffect, nextPickup, parseWeekday, pickupInWeek, routeDayAt, type PickupResult } from './refuse';
import { clipQuote } from './text';
import { diffDays, mondayOf, WEEKDAYS, ymdInZone } from './time';
import type {
  FacilitiesFile,
  Notice,
  NoticesFile,
  OrdinanceFile,
  ParcelMatch,
  PermitRule,
  PermitsFile,
  RefuseDelay,
  RefuseFile,
  Source,
  ToolResult,
  TrashDistrictsFile,
} from './types';
import { deckRule, districtRules, type DeckOutcome } from './zoning';
import { titleOverlay, zoningAt, type ZoningAtPoint } from './zoningmap';

export interface DataProvider {
  city: CityConfig;
  now(): Date;
  fetch: FetchLike;
  notices(): Promise<NoticesFile | null>;
  refuse(): Promise<RefuseFile | null>;
  facilities(): Promise<FacilitiesFile>;
  ordinance(): Promise<OrdinanceFile | null>;
  permits(): Promise<PermitsFile | null>;
  trashDistricts(): Promise<TrashDistrictsFile | null>;
  streets(): Promise<StreetIndex>;
}

/** Notices older than this many hours get a visible warning. */
export const NOTICE_STALE_HOURS = 6;

export function today(dp: DataProvider): string {
  return ymdInZone(dp.now(), dp.city.timeZone);
}

function hoursSince(iso: string, now: Date): number {
  return (now.getTime() - new Date(iso).getTime()) / 3_600_000;
}

function noticeFreshnessWarning(dp: DataProvider, notices: NoticesFile | null): string[] {
  if (!notices) return ['The city notices could not be loaded, so a closure posted on the city website might be missing.'];
  const h = hoursSince(notices.checkedAt, dp.now());
  const failed = notices.feeds.filter((f) => !f.ok).map((f) => f.name);
  const out: string[] = [];
  if (h > NOTICE_STALE_HOURS) out.push(`The city notices were last checked ${Math.round(h)} hours ago.`);
  if (failed.length) out.push(`These notice sources failed on the last check: ${failed.join(', ')}.`);
  return out;
}

function parcelSource(dp: DataProvider): Source {
  return {
    kind: 'gis',
    title: `${dp.city.shortName} parcel layer (address and zoning district)`,
    url: dp.city.endpoints.parcels,
    checkedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------------------------------------
// find_address

export interface AddressToolData {
  query: string;
  match: AddressMention | null;
  parcels: ParcelMatch[];
  /** When the number has no parcel, the closest numbers on the same street. */
  nearby?: number[];
}

/** The two house numbers on a street closest to one that has no parcel. Only the number field is requested. */
async function nearbyNumbers(dp: DataProvider, street: string, number: number): Promise<number[]> {
  const { features } = await arcgisQuery(dp.fetch, dp.city.endpoints.parcels, {
    where: `property_address_street = ${sqlString(street)} AND property_address_number BETWEEN ${Math.max(0, number - 400)} AND ${number + 400}`,
    outFields: 'property_address_number',
    returnGeometry: 'false',
    resultRecordCount: '200',
  });
  const nums = [...new Set(features.map((f) => Number(f.attributes.property_address_number)).filter((n) => n > 0))];
  return nums.sort((a, b) => Math.abs(a - number) - Math.abs(b - number) || a - b).slice(0, 2).sort((a, b) => a - b);
}

export async function findAddressTool(dp: DataProvider, input: { address: string }): Promise<ToolResult<AddressToolData>> {
  const streets = await dp.streets();
  const match = findAddress(input.address, streets);
  if (!match) {
    return {
      ok: false,
      error: `I could not find a ${dp.city.shortName} street address in "${input.address}". Please give the house number and street, for example 40555 Utica Road.`,
      data: { query: input.address, match: null, parcels: [] },
      sources: [],
      warnings: [],
    };
  }
  try {
    const parcels = await lookupParcels(dp.fetch, dp.city.endpoints.parcels, dp.city.parcelFields, match);
    if (!parcels.length) {
      // The street is real but the number is not, which happens with campus addresses (the Library's published
      // 40255 Dodge Park is recorded as 40250). Offer the closest numbers on the same street.
      const near = await nearbyNumbers(dp, match.street, match.number).catch(() => []);
      const street = titleCaseStreet(match.street);
      return {
        ok: false,
        error: `The city's parcel records have no ${match.number} on ${street}.${near.length ? ` The closest numbers on that street are ${near.map((n) => `${n} ${street}`).join(' and ')}.` : ''}`,
        data: { query: input.address, match, parcels, nearby: near },
        sources: [parcelSource(dp)],
        warnings: [],
      };
    }
    return {
      ok: true,
      data: { query: input.address, match, parcels },
      sources: [parcelSource(dp)],
      warnings: match.fuzzy ? [`I read the street as ${titleCaseStreet(match.street)}.`] : [],
    };
  } catch (e) {
    return {
      ok: false,
      error: `The city's parcel layer did not answer (${(e as Error).message}).`,
      data: { query: input.address, match, parcels: [] },
      sources: [parcelSource(dp)],
      warnings: [],
    };
  }
}

// ---------------------------------------------------------------------------------------------------------
// city_notices

export interface NoticesToolData {
  date: string | null;
  notices: Notice[];
  checkedAt: string | null;
}

export async function cityNoticesTool(dp: DataProvider, input: { date?: string }): Promise<ToolResult<NoticesToolData>> {
  const notices = await dp.notices();
  const list = (notices?.notices ?? []).filter((n) => !input.date || n.dates.includes(input.date));
  return {
    ok: Boolean(notices),
    error: notices ? undefined : 'The city notices could not be loaded.',
    data: { date: input.date ?? null, notices: list, checkedAt: notices?.checkedAt ?? null },
    sources: list.map((n) => ({ kind: 'notice', title: n.title, url: n.url, checkedAt: notices?.checkedAt, quote: clipQuote(n.text, 280) })),
    warnings: noticeFreshnessWarning(dp, notices),
  };
}

// ---------------------------------------------------------------------------------------------------------
// facility_status

export async function facilityStatusTool(
  dp: DataProvider,
  input: { facility: string; date: string },
): Promise<ToolResult<FacilityStatus>> {
  const id = lexiconEntry(input.facility)?.id ?? findFacilities(input.facility)[0]?.id;
  if (!id) {
    return { ok: false, error: `I don't know a city building called "${input.facility}".`, sources: [], warnings: [] };
  }
  const [facilities, notices] = await Promise.all([dp.facilities(), dp.notices()]);
  const status = facilityStatus(id, input.date, facilities, notices);
  return { ok: true, data: status, sources: status.sources, warnings: noticeFreshnessWarning(dp, notices) };
}

// ---------------------------------------------------------------------------------------------------------
// trash_pickup

export interface TrashToolData {
  address: string;
  parcelId: string;
  /** Null when the collection map could not be read; the holiday rule is still filled in. */
  routeWeekday: number | null;
  routeDay: string | null;
  /** "snapshot" when the copied districts answered, "live" when the city's server did. */
  via: 'snapshot' | 'live';
  pickup: PickupResult | null;
  /** When the week asked about has already had its pickup, the next one after today. */
  next?: PickupResult;
  holiday?: { date: string; name: string; listed: boolean; delay?: RefuseDelay; pickup: PickupResult | null };
  upcomingDelays: RefuseDelay[];
  rules: string[];
}

async function liveRouteDay(dp: DataProvider, lon: number, lat: number): Promise<{ weekday: number; attrs: Record<string, unknown> } | null> {
  const { features } = await arcgisQuery(
    dp.fetch,
    dp.city.endpoints.trashCollection,
    {
      geometry: `${lon},${lat}`,
      geometryType: 'esriGeometryPoint',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      outFields: '*',
      returnGeometry: 'false',
    },
    6000,
  );
  for (const f of features) {
    for (const v of Object.values(f.attributes)) {
      const wd = parseWeekday(v);
      if (wd !== null) return { weekday: wd, attrs: f.attributes };
    }
  }
  return null;
}

export async function trashPickupTool(
  dp: DataProvider,
  input: { address: string; date?: string; holiday?: { date: string; name: string } },
): Promise<ToolResult<TrashToolData>> {
  const addr = await findAddressTool(dp, { address: input.address });
  if (!addr.ok || !addr.data?.parcels.length) return { ok: false, error: addr.error, sources: addr.sources, warnings: addr.warnings };
  const parcel = addr.data.parcels[0];
  const [districts, refuse] = await Promise.all([dp.trashDistricts(), dp.refuse()]);
  const sources: Source[] = [...addr.sources];
  const warnings: string[] = [...addr.warnings];

  let routeWeekday: number | null = null;
  let via: 'snapshot' | 'live' = 'snapshot';
  if (parcel.lon !== null && parcel.lat !== null && districts) {
    const r = routeDayAt(parcel.lon, parcel.lat, districts);
    if (r) routeWeekday = r.weekday;
    sources.push({
      kind: 'gis',
      title: `${dp.city.shortName} refuse collection districts (saved copy of the city's map)`,
      url: dp.city.endpoints.trashLookupApp,
      checkedAt: districts.snapshotAt,
    });
  }
  if (routeWeekday === null && parcel.lon !== null && parcel.lat !== null) {
    try {
      const live = await liveRouteDay(dp, parcel.lon, parcel.lat);
      if (live) {
        routeWeekday = live.weekday;
        via = 'live';
        sources.push({ kind: 'gis', title: `${dp.city.shortName} refuse collection districts`, url: dp.city.endpoints.trashLookupApp, checkedAt: new Date().toISOString() });
      }
    } catch (e) {
      warnings.push(`The city's map server did not answer (${(e as Error).message}).`);
    }
  }
  if (routeWeekday === null) {
    // The address is real but the district map is out of reach. The holiday rule is still useful, so it is
    // returned for every route instead of an error.
    const holidayDelay = input.holiday && refuse ? refuse.delays.find((d) => d.date === input.holiday!.date) : undefined;
    if (refuse) sources.push({ kind: 'schedule', title: `${dp.city.shortName} Refuse Collection page, holiday delays`, url: refuse.url, checkedAt: refuse.checkedAt, quote: holidayDelay?.ruleVerbatim });
    return {
      ok: false,
      error: `I found ${parcel.address}, but the city's collection map is not answering right now, so I can't tell its pickup day. The city's own lookup is ${dp.city.endpoints.trashLookupApp}.`,
      data: {
        address: parcel.address,
        parcelId: parcel.parcelId,
        routeWeekday: null,
        routeDay: null,
        via: 'snapshot',
        pickup: null,
        holiday: input.holiday ? { date: input.holiday.date, name: input.holiday.name, listed: Boolean(holidayDelay), delay: holidayDelay, pickup: null } : undefined,
        upcomingDelays: (refuse?.delays ?? []).filter((d) => diffDays(today(dp), d.date) >= 0 && diffDays(today(dp), d.date) <= 45),
        rules: refuse?.rules.map((r) => r.text) ?? [],
      },
      sources,
      warnings,
    };
  }

  const delays = refuse?.delays ?? [];
  if (!refuse) warnings.push('The holiday delay list could not be loaded, so holiday changes are not included.');
  else
    sources.push({
      kind: 'schedule',
      title: `${dp.city.shortName} Refuse Collection page, ${new Date(refuse.checkedAt).getUTCFullYear()} holiday delays`,
      url: refuse.url,
      checkedAt: refuse.checkedAt,
    });

  const day = today(dp);
  const from = input.date ?? day;
  const pickup = input.date ? pickupInWeek(routeWeekday, mondayOf(input.date), delays) : nextPickup(routeWeekday, from, delays);
  const next = diffDays(day, pickup.date) < 0 ? nextPickup(routeWeekday, day, delays) : undefined;
  let holiday: TrashToolData['holiday'];
  if (input.holiday && refuse) {
    const h = holidayEffect(routeWeekday, input.holiday.date, refuse);
    holiday = { date: input.holiday.date, name: input.holiday.name, ...h };
    if (h.delay) sources.push({ kind: 'schedule', title: `${h.delay.holiday} delay`, url: refuse.url, checkedAt: refuse.checkedAt, quote: h.delay.ruleVerbatim });
  }
  const upcomingDelays = delays.filter((d) => diffDays(day, d.date) >= 0 && diffDays(day, d.date) <= 45);
  return {
    ok: true,
    data: {
      address: parcel.address,
      parcelId: parcel.parcelId,
      routeWeekday,
      routeDay: WEEKDAYS[routeWeekday],
      via,
      pickup,
      next,
      holiday,
      upcomingDelays,
      rules: refuse?.rules.map((r) => r.text) ?? [],
    },
    sources,
    warnings,
  };
}

// ---------------------------------------------------------------------------------------------------------
// zoning_lookup and deck_rules

export interface DistrictResolution {
  district: string | null;
  /** Where the district came from: the zoning map at the parcel's centre, or the parcel record. */
  from: 'zoning-map' | 'parcel-record' | 'none';
  parcelRecord: string | null;
  zoningMap: ZoningAtPoint | null;
  overlays: string[];
}

/**
 * The zoning map wins over the parcel record, because the map was edited more recently. A disagreement or an
 * overlay (consent judgement, contract zone, form-based district) becomes a warning the resident sees.
 */
export async function resolveDistrict(dp: DataProvider, parcel: ParcelMatch): Promise<{ res: DistrictResolution; warnings: string[]; sources: Source[] }> {
  const warnings: string[] = [];
  const sources: Source[] = [];
  let map: ZoningAtPoint | null = null;
  if (parcel.lon !== null && parcel.lat !== null) {
    try {
      map = await zoningAt(dp.fetch, dp.city.endpoints.zoningMap, parcel.lon, parcel.lat);
      sources.push({ kind: 'gis', title: `${dp.city.shortName} zoning map layer`, url: dp.city.endpoints.zoningMap, checkedAt: new Date().toISOString() });
    } catch (e) {
      warnings.push(`The zoning map did not answer (${(e as Error).message}), so the district comes from the parcel record.`);
    }
  }
  const district = map?.base ?? parcel.zoning ?? null;
  const from = map?.base ? 'zoning-map' : parcel.zoning ? 'parcel-record' : 'none';
  if (map?.base && parcel.zoning && map.base !== parcel.zoning) {
    warnings.push(`The zoning map shows ${map.base} here while the parcel record says ${parcel.zoning}. The map is newer, so this uses ${map.base}.`);
  }
  const overlays = map?.overlays ?? [];
  for (const o of overlays) {
    warnings.push(`This parcel is inside the ${titleOverlay(o)} area, where special terms can replace the district's standard yard rules. The Planning Division can confirm.`);
  }
  return { res: { district, from, parcelRecord: parcel.zoning, zoningMap: map, overlays }, warnings, sources };
}

export interface ZoningToolData {
  address: string;
  parcelId: string;
  district: string | null;
  resolution: DistrictResolution;
  rules: ReturnType<typeof districtRules> | null;
}

export async function zoningTool(dp: DataProvider, input: { address: string }): Promise<ToolResult<ZoningToolData>> {
  const addr = await findAddressTool(dp, { address: input.address });
  if (!addr.ok || !addr.data?.parcels.length) return { ok: false, error: addr.error, sources: addr.sources, warnings: addr.warnings };
  const parcel = addr.data.parcels[0];
  const [ordinance, resolved] = await Promise.all([dp.ordinance(), resolveDistrict(dp, parcel)]);
  const district = resolved.res.district;
  const rules = ordinance ? districtRules(ordinance, district) ?? null : null;
  const sources = [...addr.sources, ...resolved.sources];
  if (rules) sources.push(rules.source);
  return {
    ok: true,
    data: { address: parcel.address, parcelId: parcel.parcelId, district, resolution: resolved.res, rules },
    sources,
    warnings: [...addr.warnings, ...resolved.warnings],
  };
}

export interface DeckToolData {
  address: string;
  parcelId: string;
  district: string | null;
  resolution: DistrictResolution;
  outcome: DeckOutcome;
  permit: PermitRule | null;
}

export async function deckRulesTool(dp: DataProvider, input: { address: string }): Promise<ToolResult<DeckToolData>> {
  const addr = await findAddressTool(dp, { address: input.address });
  if (!addr.ok || !addr.data?.parcels.length) return { ok: false, error: addr.error, sources: addr.sources, warnings: addr.warnings };
  const parcel = addr.data.parcels[0];
  const [ordinance, permits, resolved] = await Promise.all([dp.ordinance(), dp.permits(), resolveDistrict(dp, parcel)]);
  if (!ordinance) return { ok: false, error: 'The zoning rules could not be loaded.', sources: addr.sources, warnings: addr.warnings };
  const district = resolved.res.district;
  const outcome = deckRule(ordinance, district);
  const permit = permits?.rules.find((r) => r.project === 'deck') ?? null;
  const sources = [...addr.sources, ...resolved.sources];
  if (outcome.kind === 'ok') sources.push(...outcome.answer.sources);
  if (permit) sources.push(...permit.sources);
  return {
    ok: true,
    data: { address: parcel.address, parcelId: parcel.parcelId, district, resolution: resolved.res, outcome, permit },
    sources,
    warnings: [...addr.warnings, ...resolved.warnings],
  };
}

// ---------------------------------------------------------------------------------------------------------
// permit_requirements

export async function permitTool(dp: DataProvider, input: { project: string }): Promise<ToolResult<PermitRule>> {
  const permits = await dp.permits();
  const rule = permits?.rules.find((r) => r.project === input.project.toLowerCase());
  if (!rule) {
    return {
      ok: false,
      error: `I don't have the city's permit rule for "${input.project}". The city's permit page is ${dp.city.endpoints.permitsPage}.`,
      sources: [],
      warnings: [],
    };
  }
  return { ok: true, data: rule, sources: rule.sources, warnings: [] };
}

/** Resolves free-text date words for callers (such as MCP clients) that pass "tomorrow" or "Dec 17". */
export function resolveDate(dp: DataProvider, text: string | undefined): string {
  const base = today(dp);
  if (!text) return base;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  return findDates(text, base)[0]?.date ?? base;
}
