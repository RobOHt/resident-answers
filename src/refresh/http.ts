import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DATA_DIR = join(ROOT, 'web', 'public', 'data');

const UA = 'resident-answers/0.1 (independent demo; +https://github.com/RobOHt/resident-answers)';

export async function httpGet(url: string, timeoutMs = 15000, tries = 3): Promise<{ status: number; text: string }> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: controller.signal });
      const text = await res.text();
      if (res.status >= 500 && i < tries - 1) {
        last = new Error(`HTTP ${res.status}`);
        await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
        continue;
      }
      return { status: res.status, text };
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    } finally {
      clearTimeout(timer);
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

export async function httpJson<T>(url: string, timeoutMs?: number): Promise<T> {
  const { status, text } = await httpGet(url, timeoutMs);
  if (status !== 200) throw new Error(`HTTP ${status}`);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Not JSON (starts with ${JSON.stringify(text.slice(0, 60))})`);
  }
}

export function dataPath(name: string): string {
  return join(DATA_DIR, name);
}

export function readData<T>(name: string): T | null {
  const p = dataPath(name);
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, 'utf8')) as T;
}

/** Writes JSON only when the meaningful content changed, so a refresh with no news makes no commit. */
export function writeData(name: string, value: unknown, ignoreKeys: string[] = ['checkedAt']): boolean {
  const p = dataPath(name);
  mkdirSync(dirname(p), { recursive: true });
  const strip = (v: unknown): unknown =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([k]) => !ignoreKeys.includes(k)).map(([k, x]) => [k, strip(x)]))
      : Array.isArray(v)
        ? v.map(strip)
        : v;
  const next = JSON.stringify(value, null, 2) + '\n';
  if (existsSync(p)) {
    const prev = JSON.parse(readFileSync(p, 'utf8'));
    if (JSON.stringify(strip(prev)) === JSON.stringify(strip(value))) {
      writeFileSync(p, next);
      return false;
    }
  }
  writeFileSync(p, next);
  return true;
}
