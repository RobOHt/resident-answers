/**
 * Evaluation parts that need the curated city data (hours, ordinance) or the network.
 * Filled in once the ordinance and facility research is in web/public/data.
 */
import type { DataProvider } from '../src/core/tools';

export interface PartResult {
  id: string;
  title: string;
  passed: number;
  total: number;
  rows: Record<string, unknown>[];
  notes: string[];
}

type ReplayProvider = (now: string, noticesPath: string) => DataProvider;

export async function replayParts(_replayProvider: ReplayProvider): Promise<PartResult[]> {
  return [];
}

export async function facilityParts(_replayProvider: ReplayProvider): Promise<PartResult[]> {
  return [];
}

export async function liveParts(): Promise<PartResult[]> {
  return [];
}
