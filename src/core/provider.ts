/**
 * One DataProvider for the browser, the MCP server, the tests and the evaluation. Only `load` differs:
 * the browser fetches ./data/*.json, Node reads files or fetches the published site.
 */
import type { CityConfig } from '../city/sterling-heights';
import { StreetIndex } from './address';
import type { FetchLike } from './arcgis';
import type { DataProvider } from './tools';
import type {
  FacilitiesFile,
  NoticesFile,
  OrdinanceFile,
  PermitsFile,
  RefuseFile,
  TrashDistrictsFile,
} from './types';

export type DataName = 'notices' | 'refuse' | 'facilities' | 'ordinance' | 'permits' | 'trash-districts' | 'streets' | 'status';

export interface ProviderOptions {
  city: CityConfig;
  fetch: FetchLike;
  load: (name: DataName) => Promise<unknown>;
  now?: () => Date;
}

export function createProvider(opts: ProviderOptions): DataProvider {
  const cache = new Map<DataName, Promise<unknown>>();
  const get = <T>(name: DataName, required = false): Promise<T | null> => {
    if (!cache.has(name)) {
      cache.set(
        name,
        opts.load(name).catch((e) => {
          cache.delete(name);
          if (required) throw e;
          return null;
        }),
      );
    }
    return cache.get(name)! as Promise<T | null>;
  };
  let streetIndex: Promise<StreetIndex> | null = null;
  return {
    city: opts.city,
    now: opts.now ?? (() => new Date()),
    fetch: opts.fetch,
    notices: () => get<NoticesFile>('notices'),
    refuse: () => get<RefuseFile>('refuse'),
    facilities: async () =>
      (await get<FacilitiesFile>('facilities')) ?? { city: opts.city.id, retrieved: '', facilities: [], holidayClosures: [] },
    ordinance: () => get<OrdinanceFile>('ordinance'),
    permits: () => get<PermitsFile>('permits'),
    trashDistricts: () => get<TrashDistrictsFile>('trash-districts'),
    streets: () => {
      if (!streetIndex) streetIndex = get<string[]>('streets').then((s) => new StreetIndex(s ?? []));
      return streetIndex;
    },
  };
}
