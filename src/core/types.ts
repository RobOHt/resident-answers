export type Lang = 'en' | 'ar';

/** Where a fact came from, shown under every answer and returned by every tool. */
export interface Source {
  kind: 'notice' | 'gis' | 'ordinance' | 'page' | 'document' | 'schedule';
  title: string;
  url: string;
  /** When the program last read this source successfully (ISO time). */
  checkedAt?: string;
  /** A short verbatim quote that supports the answer. */
  quote?: string;
}

export interface ToolResult<T> {
  ok: boolean;
  data?: T;
  /** Why the tool could not answer, in plain words. */
  error?: string;
  sources: Source[];
  /** Things the reader should know, such as data that has not been refreshed for a while. */
  warnings: string[];
}

export interface ToolCallRecord {
  tool: string;
  input: Record<string, unknown>;
  ok: boolean;
  ms: number;
  /** One line describing the result, for the trace panel. */
  summary: string;
  output?: unknown;
}

// ---------------------------------------------------------------------------------------------------------
// Data files. The refresh scripts write them and the web page, the MCP server and the evaluation read them.

export interface FeedStatus {
  name: string;
  url: string;
  ok: boolean;
  checkedAt: string;
  error?: string;
  items?: number;
}

export type NoticeEffectKind = 'closed' | 'opens_at' | 'closes_at' | 'normal' | 'delay' | 'mentioned';

/** One thing a notice says about one facility (or service) on one date. */
export interface NoticeEffect {
  facility: string;
  date: string;
  kind: NoticeEffectKind;
  /** "17:00" for opens_at and closes_at. */
  time?: string;
  /** The sentence the effect came from, verbatim. */
  sentence: string;
}

export interface Notice {
  id: string;
  source: 'splash' | 'alert' | 'news' | 'calendar';
  title: string;
  /** Plain text of the notice, verbatim apart from removed HTML tags. */
  text: string;
  url: string;
  displayFrom?: string;
  displayUntil?: string;
  lastModified?: string;
  published?: string;
  /** Every date the notice talks about. */
  dates: string[];
  effects: NoticeEffect[];
}

export interface NoticesFile {
  city: string;
  checkedAt: string;
  feeds: FeedStatus[];
  notices: Notice[];
}

export interface RefuseDelay {
  holiday: string;
  date: string;
  ruleVerbatim: string;
  /** Collection weekdays (0 to 6) that move, for example [5] for "Friday only". */
  affectedWeekdays: number[];
  shiftDays: number;
}

export interface RefuseFile {
  city: string;
  checkedAt: string;
  url: string;
  ok: boolean;
  delays: RefuseDelay[];
  rules: { text: string; url: string }[];
}

export interface TrashDistrictsFile {
  city: string;
  /** When the polygons were copied from the city's server. */
  snapshotAt: string;
  url: string;
  dayField: string;
  featureCount: number;
  /** GeoJSON FeatureCollection in WGS84. */
  geojson: {
    type: 'FeatureCollection';
    features: { type: 'Feature'; properties: Record<string, unknown>; geometry: GeoJsonGeometry | null }[];
  };
}

export type GeoJsonGeometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] };

export interface FacilityHours {
  /** Weekday indexes, 0 is Sunday. */
  days: number[];
  open: string;
  close: string;
  note?: string;
  /** Seasonal hours apply only between these dates, inclusive (YYYY-MM-DD). */
  from?: string;
  to?: string;
  /** The season as the city writes it, for example "Labor Day to Memorial Day". */
  season?: string;
}

export interface Facility {
  id: string;
  name: string;
  nameAr: string;
  aliases: string[];
  aliasesAr: string[];
  address?: string;
  phone?: string;
  hours: FacilityHours[];
  hoursNote?: string;
  source?: Source;
}

export interface HolidayClosure {
  date: string;
  name: string;
  facilities: string[];
  source: Source;
}

export interface FacilitiesFile {
  city: string;
  retrieved: string;
  facilities: Facility[];
  holidayClosures: HolidayClosure[];
}

export interface DistrictRules {
  code: string;
  name?: string;
  frontYardFt?: number;
  sideYardLeastFt?: number;
  sideYardTotalFt?: number;
  rearYardFt?: number;
  maxHeightFt?: number;
  maxHeightStories?: number;
  minLotAreaSqft?: number;
  minLotWidthFt?: number;
  footnotes: { id: string; text: string }[];
  /** Conflicts or exceptions the resident should know about, in plain words. */
  caveats?: string[];
  /** The same caveats in Arabic, in the same order. */
  caveatsAr?: string[];
  source: Source;
}

export interface OrdinanceFile {
  city: string;
  retrieved: string;
  districts: Record<string, DistrictRules>;
  deck: {
    maxRearProjectionFt: number;
    conditions: string[];
    source: Source;
  };
  notes: string[];
}

export interface PermitRule {
  project: string;
  required: 'yes' | 'no' | 'conditional' | 'unknown';
  summary: string;
  summaryAr?: string;
  conditions?: string;
  documents: { title: string; url: string }[];
  sources: Source[];
}

export interface PermitsFile {
  city: string;
  checkedAt: string;
  url: string;
  rules: PermitRule[];
}

export interface ParcelMatch {
  parcelId: string;
  address: string;
  zoning: string | null;
  use: string | null;
  acreage: number | null;
  frontageFt: number | null;
  lon: number | null;
  lat: number | null;
}
