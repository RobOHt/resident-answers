/**
 * The tools a resident assistant calls. The web page and the MCP server share this file, so a model in
 * GovAI would get exactly the answers the demo shows. Every tool only reads public data.
 */
import type { CityConfig } from '../city/sterling-heights';
import { findDates } from '../nlu/dates';
import { findAddress, lookupParcels, StreetIndex, titleCaseStreet, type AddressMention } from './address';
import { arcgisQuery, type FetchLike } from './arcgis';
import { facilityStatus, findFacilities, lexiconEntry, type FacilityStatus } from './facilities';
import { holidayEffect, nextPickup, parseWeekday, pickupInWeek, routeDayAt, type PickupResult } from './refuse';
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
    checkedAt: dp.now().toISOString(),
  };
}

// ---------------------------------------------------------------------------------------------------------
// find_address

export interface AddressToolData {
  query: string;
  match: AddressMention | null;
  parcels: ParcelMatch[];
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
      return {
        ok: false,
        error: `${match.number} ${titleCaseStreet(match.street)} is a ${dp.city.shortName} street, but no parcel has that house number.`,
        data: { query: input.address, match, parcels },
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
    sources: list.map((n) => ({ kind: 'notice', title: n.title, url: n.url, checkedAt: notices?.checkedAt, quote: n.text.slice(0, 280) })),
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
  routeWeekday: number;
  routeDay: string;
  /** "snapshot" when the city's server was down and the copied districts answered. */
  via: 'snapshot' | 'live';
  pickup: PickupResult;
  holiday?: { date: string; name: string; listed: boolean; delay?: RefuseDelay; pickup: PickupResult };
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
      title: `${dp.city.shortName} refuse collection districts (copied ${districts.snapshotAt.slice(0, 10)})`,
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
        sources.push({ kind: 'gis', title: `${dp.city.shortName} refuse collection districts`, url: dp.city.endpoints.trashLookupApp, checkedAt: dp.now().toISOString() });
      }
    } catch (e) {
      warnings.push(`The city's map server did not answer (${(e as Error).message}).`);
    }
  }
  if (routeWeekday === null) {
    return {
      ok: false,
      error: `I found ${parcel.address}, but not its collection district. The city's own lookup is at ${dp.city.endpoints.trashLookupApp}.`,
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

export interface ZoningToolData {
  address: string;
  parcelId: string;
  district: string | null;
  rules: ReturnType<typeof districtRules> | null;
}

export async function zoningTool(dp: DataProvider, input: { address: string }): Promise<ToolResult<ZoningToolData>> {
  const addr = await findAddressTool(dp, { address: input.address });
  if (!addr.ok || !addr.data?.parcels.length) return { ok: false, error: addr.error, sources: addr.sources, warnings: addr.warnings };
  const parcel = addr.data.parcels[0];
  const ordinance = await dp.ordinance();
  const rules = ordinance ? districtRules(ordinance, parcel.zoning) ?? null : null;
  const sources = [...addr.sources];
  if (rules) sources.push(rules.source);
  return {
    ok: true,
    data: { address: parcel.address, parcelId: parcel.parcelId, district: parcel.zoning, rules },
    sources,
    warnings: addr.warnings,
  };
}

export interface DeckToolData {
  address: string;
  parcelId: string;
  district: string | null;
  outcome: DeckOutcome;
  permit: PermitRule | null;
}

export async function deckRulesTool(dp: DataProvider, input: { address: string }): Promise<ToolResult<DeckToolData>> {
  const addr = await findAddressTool(dp, { address: input.address });
  if (!addr.ok || !addr.data?.parcels.length) return { ok: false, error: addr.error, sources: addr.sources, warnings: addr.warnings };
  const parcel = addr.data.parcels[0];
  const [ordinance, permits] = await Promise.all([dp.ordinance(), dp.permits()]);
  if (!ordinance) return { ok: false, error: 'The zoning rules could not be loaded.', sources: addr.sources, warnings: addr.warnings };
  const outcome = deckRule(ordinance, parcel.zoning);
  const permit = permits?.rules.find((r) => r.project === 'deck') ?? null;
  const sources = [...addr.sources];
  if (outcome.kind === 'ok') sources.push(...outcome.answer.sources);
  if (permit) sources.push(...permit.sources);
  return {
    ok: true,
    data: { address: parcel.address, parcelId: parcel.parcelId, district: parcel.zoning, outcome, permit },
    sources,
    warnings: addr.warnings,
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
