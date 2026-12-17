/**
 * Reads the zoning district at a point from the city's zoning map layer, which is newer than the zoning
 * field on the parcel layer. The map stacks three kinds of polygons, and only the first kind is a district:
 *   base districts such as "R-60", "RM-2" or "C-3";
 *   generic categories such as "R-Residential" or "O-Office", which only colour the map;
 *   overlays and special areas such as "CONSENT JUDGEMENT", "CONTRACT ZONE" or "UTICA TRIANGLE DISTRICT",
 *   where negotiated or form-based rules may replace the district's numbers.
 */
import { arcgisQuery, type FetchLike } from './arcgis';

const BASE = /^(?:(?:R|RM|C|O|M|P)-\d+|R-2|MHP|TRO|PCD|FP|O-R)$/;
const CATEGORY = /^[A-Z]{1,3}(?:-[A-Z]{1,2})?-[A-Z][a-z]/;

export interface ZoningAtPoint {
  base: string | null;
  overlays: string[];
  raw: string[];
}

export function classifyZoningValues(values: string[]): ZoningAtPoint {
  const raw = values.map((v) => v.trim()).filter(Boolean);
  const bases = raw.filter((v) => BASE.test(v));
  const overlays = raw.filter((v) => !BASE.test(v) && !CATEGORY.test(v));
  return { base: bases[0] ?? null, overlays: [...new Set(overlays)], raw };
}

export async function zoningAt(fetchImpl: FetchLike, layerUrl: string, lon: number, lat: number): Promise<ZoningAtPoint> {
  const { features } = await arcgisQuery(
    fetchImpl,
    layerUrl,
    {
      geometry: `${lon},${lat}`,
      geometryType: 'esriGeometryPoint',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      outFields: 'narrative',
      returnGeometry: 'false',
    },
    8000,
  );
  return classifyZoningValues(features.map((f) => String(f.attributes.narrative ?? '')));
}

/** "CONSENT JUDGEMENT" reads better as "Consent Judgement". */
export function titleOverlay(v: string): string {
  return v
    .toLowerCase()
    .replace(/\bdistrct\b/, 'district')
    .replace(/(^|[\s/])([a-z])/g, (_m, p: string, c: string) => p + c.toUpperCase());
}
