import { describe, expect, it } from 'vitest';
import { classifyZoningValues, titleOverlay } from '../src/core/zoningmap';

describe('reading the zoning map', () => {
  it('keeps the base district and drops the colour categories', () => {
    expect(classifyZoningValues(['R-Residential', 'R-60'])).toEqual({ base: 'R-60', overlays: [], raw: ['R-Residential', 'R-60'] });
    expect(classifyZoningValues(['O-Office', 'VAN DYKE MIXED USE DISTRCT', 'O-2']).base).toBe('O-2');
  });

  it('reports overlays that can replace the standard rules', () => {
    const z = classifyZoningValues(['CONSENT JUDGEMENT', 'R-Residential', 'R-60']);
    expect(z.base).toBe('R-60');
    expect(z.overlays).toEqual(['CONSENT JUDGEMENT']);
    expect(classifyZoningValues(['O-R-Office Research', 'O-R']).base).toBe('O-R');
    expect(classifyZoningValues(['PCD-Planned Center District']).base).toBeNull();
  });

  it('formats overlay names', () => {
    expect(titleOverlay('VAN DYKE MIXED USE DISTRCT')).toBe('Van Dyke Mixed Use District');
    expect(titleOverlay('NEIGHBORHOOD/DISTRICT NODE')).toBe('Neighborhood/District Node');
  });
});
