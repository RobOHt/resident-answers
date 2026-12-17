/** A small ArcGIS REST query client with a timeout and readable errors. */

export type FetchLike = (input: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

export interface ArcgisFeature {
  attributes: Record<string, unknown>;
  centroid?: { x: number; y: number };
  geometry?: unknown;
}

export class ArcgisError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ArcgisError';
  }
}

export async function arcgisQuery(
  fetchImpl: FetchLike,
  layerUrl: string,
  params: Record<string, string>,
  timeoutMs = 9000,
): Promise<{ features: ArcgisFeature[]; exceededTransferLimit?: boolean }> {
  const qs = new URLSearchParams({ f: 'json', ...params });
  const url = `${layerUrl}/query?${qs.toString()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetchImpl(url, { signal: controller.signal });
  } catch (e) {
    throw new ArcgisError(
      (e as Error)?.name === 'AbortError' ? `The map server did not answer within ${timeoutMs / 1000} seconds` : `Could not reach the map server (${(e as Error)?.message ?? e})`,
    );
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new ArcgisError(`The map server answered HTTP ${res.status}`, res.status);
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new ArcgisError('The map server sent something that is not JSON');
  }
  const b = body as { error?: { code?: number; message?: string }; features?: ArcgisFeature[]; exceededTransferLimit?: boolean };
  if (b.error) throw new ArcgisError(`The map server reported an error: ${b.error.message ?? b.error.code}`, b.error.code);
  return { features: b.features ?? [], exceededTransferLimit: b.exceededTransferLimit };
}

/** Escapes a string for an ArcGIS SQL where clause. */
export function sqlString(s: string): string {
  return `'${s.replace(/'/g, "''")}'`;
}
