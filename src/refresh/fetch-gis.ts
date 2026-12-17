/** Copies the refuse collection districts and the street name list from the city's map layers. */
import type { CityConfig } from '../city/sterling-heights';
import { parseWeekday } from '../core/refuse';
import type { TrashDistrictsFile } from '../core/types';
import { httpJson } from './http';

interface GeoJsonFC {
  type: 'FeatureCollection';
  features: { type: 'Feature'; properties: Record<string, unknown>; geometry: unknown }[];
}

/** Picks the attribute that holds the weekday: the field whose values all read as weekdays. */
export function detectDayField(features: { properties: Record<string, unknown> }[]): string | null {
  if (!features.length) return null;
  const keys = Object.keys(features[0].properties);
  let best: { key: string; score: number } | null = null;
  for (const k of keys) {
    const vals = features.map((f) => f.properties[k]);
    const hits = vals.filter((v) => parseWeekday(v) !== null).length;
    const distinct = new Set(vals.map((v) => parseWeekday(v))).size;
    const score = hits / vals.length + (distinct >= 3 ? 1 : 0) + (/day|pickup|collect|route/i.test(k) ? 0.5 : 0);
    if (hits === vals.length && (!best || score > best.score)) best = { key: k, score };
  }
  return best?.key ?? null;
}

export async function fetchTrashDistricts(city: CityConfig, now = new Date()): Promise<TrashDistrictsFile> {
  const url = `${city.endpoints.trashCollection}/query?where=1%3D1&outFields=*&outSR=4326&f=geojson`;
  const fc = await httpJson<GeoJsonFC & { error?: { message?: string } }>(url, 30000);
  if ((fc as { error?: unknown }).error) throw new Error(`Map server error: ${JSON.stringify((fc as { error?: unknown }).error)}`);
  if (fc.type !== 'FeatureCollection' || !fc.features?.length) throw new Error('No districts returned');
  const dayField = detectDayField(fc.features);
  if (!dayField) throw new Error(`No weekday field among ${Object.keys(fc.features[0].properties).join(', ')}`);
  // Keep only the attributes a lookup needs, which also keeps the file small.
  const features = fc.features.map((f) => ({
    type: 'Feature' as const,
    properties: { [dayField]: f.properties[dayField] },
    geometry: f.geometry as TrashDistrictsFile['geojson']['features'][number]['geometry'],
  }));
  return {
    city: city.id,
    snapshotAt: now.toISOString(),
    url: city.endpoints.trashCollection,
    dayField,
    featureCount: features.length,
    geojson: { type: 'FeatureCollection', features },
  };
}

export async function fetchStreets(city: CityConfig): Promise<string[]> {
  const out = new Set<string>();
  let offset = 0;
  for (let page = 0; page < 10; page++) {
    const qs = new URLSearchParams({
      where: 'property_address_street IS NOT NULL',
      outFields: 'property_address_street',
      returnDistinctValues: 'true',
      returnGeometry: 'false',
      orderByFields: 'property_address_street',
      resultOffset: String(offset),
      resultRecordCount: '1000',
      f: 'json',
    });
    const res = await httpJson<{ features: { attributes: { property_address_street: string | null } }[]; exceededTransferLimit?: boolean }>(
      `${city.endpoints.parcels}/query?${qs}`,
    );
    for (const f of res.features) if (f.attributes.property_address_street) out.add(f.attributes.property_address_street.trim().toUpperCase());
    if (!res.exceededTransferLimit && res.features.length < 1000) break;
    offset += res.features.length;
  }
  if (out.size < 500) throw new Error(`Only ${out.size} street names came back`);
  return [...out].sort();
}
