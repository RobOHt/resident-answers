/**
 * Zoning rules for a parcel's district, and the deck rule from Section 28.10 of the zoning ordinance:
 * a decorative deck may project up to 15 feet into the required rear yard, so it can come as close to the
 * rear lot line as the required rear yard minus 15 feet.
 */
import type { DistrictRules, OrdinanceFile, Source } from './types';

export interface DeckAnswer {
  district: string;
  rearYardFt: number;
  maxProjectionFt: number;
  /** Closest the deck may come to the rear lot line. */
  minFromRearLotLineFt: number;
  sideYardLeastFt?: number;
  conditions: string[];
  /** Exceptions for this district, such as a conflict between two sections. */
  caveats: string[];
  caveatsAr: string[];
  /** Notes that apply to every deck (easements, corner lots, deed restrictions). */
  notes: string[];
  sources: Source[];
}

export type DeckOutcome =
  | { kind: 'ok'; answer: DeckAnswer }
  | { kind: 'no-district' }
  | { kind: 'unknown-district'; district: string }
  | { kind: 'no-rear-yard'; district: string; rules: DistrictRules };

export function districtRules(ordinance: OrdinanceFile, code: string | null): DistrictRules | undefined {
  if (!code) return undefined;
  return ordinance.districts[code.trim().toUpperCase()];
}

export function deckRule(ordinance: OrdinanceFile, district: string | null): DeckOutcome {
  if (!district) return { kind: 'no-district' };
  const rules = districtRules(ordinance, district);
  if (!rules) return { kind: 'unknown-district', district };
  if (typeof rules.rearYardFt !== 'number') return { kind: 'no-rear-yard', district, rules };
  const projection = ordinance.deck.maxRearProjectionFt;
  return {
    kind: 'ok',
    answer: {
      district: rules.code,
      rearYardFt: rules.rearYardFt,
      maxProjectionFt: projection,
      minFromRearLotLineFt: Math.max(0, rules.rearYardFt - projection),
      sideYardLeastFt: rules.sideYardLeastFt,
      conditions: ordinance.deck.conditions,
      caveats: rules.caveats ?? [],
      caveatsAr: rules.caveatsAr ?? [],
      notes: ordinance.notes,
      sources: [rules.source, ordinance.deck.source],
    },
  };
}
