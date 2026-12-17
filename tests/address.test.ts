import { describe, expect, it } from 'vitest';
import { findAddress, lookupParcels, StreetIndex, titleCaseStreet } from '../src/core/address';

const streets = new StreetIndex(['UTICA', 'FORTNER', '16 HALF MILE', '14 MILE', 'SHORE LINE', 'RIVERSIDE', 'MOUND', 'DODGE PARK', 'KINGS COURT']);

describe('finding an address in a question', () => {
  it('reads the address askSterling was asked about', () => {
    const a = findAddress('What day is my trash picked up? I live at 40555 Utica Road. Does Christmas change it?', streets);
    expect(a).toMatchObject({ number: 40555, street: 'UTICA', fuzzy: false });
    expect(a?.text).toBe('40555 Utica Road');
  });

  it('reads multi-word and numbered streets', () => {
    expect(findAddress('14800 Shore Line Dr', streets)).toMatchObject({ number: 14800, street: 'SHORE LINE' });
    expect(findAddress('4500 16 1/2 Mile Rd', streets)).toMatchObject({ number: 4500, street: '16 HALF MILE' });
    expect(findAddress('at 3770 Dodge Park', streets)).toMatchObject({ number: 3770, street: 'DODGE PARK' });
  });

  it('keeps a street name that ends in a suffix word', () => {
    expect(findAddress('12 Kings Court', streets)).toMatchObject({ number: 12, street: 'KINGS COURT' });
  });

  it('allows one typo in a long street name', () => {
    expect(findAddress('43260 Fortnr Drive', streets)).toMatchObject({ number: 43260, street: 'FORTNER', fuzzy: true });
  });

  it('does not read dates or plain numbers as addresses', () => {
    expect(findAddress('Is City Hall open on Dec 17 2026?', streets)).toBeNull();
    expect(findAddress('Is it open at 5 p.m.?', streets)).toBeNull();
    expect(findAddress('I need 20 feet', streets)).toBeNull();
  });

  it('reads an address inside Arabic text, with Arabic-Indic digits', () => {
    expect(findAddress('ما هو يوم جمع القمامة في ٤٠٥٥٥ Utica Road؟', streets)).toMatchObject({ number: 40555, street: 'UTICA' });
  });

  it('title-cases street names for display', () => {
    expect(titleCaseStreet('16 HALF MILE')).toBe('16 ½ Mile');
    expect(titleCaseStreet('SHORE LINE')).toBe('Shore Line');
  });
});

describe('parcel lookup', () => {
  it('asks only for whitelisted fields and drops placeholder parcels', async () => {
    let requested = '';
    const fakeFetch = async (url: string) => {
      requested = url;
      return {
        ok: true,
        status: 200,
        text: async () => '',
        json: async () => ({
          features: [
            { attributes: { parcel_id: '-99', address: '40555 Utica Road', zoning_primary: null }, centroid: { x: -83, y: 42.6 } },
            {
              attributes: { parcel_id: '10-10-15-281-005', address: '40555 Utica Road', zoning_primary: 'R-60', parc_use_d: 'GOVERNMENTAL', total_acreage: 21.44, frontage: 0 },
              centroid: { x: -83.03, y: 42.58 },
            },
          ],
        }),
      };
    };
    const fields = ['parcel_id', 'address', 'zoning_primary'];
    const out = await lookupParcels(fakeFetch, 'https://example/Tax_Parcel/FeatureServer/0', fields, { number: 40555, street: 'UTICA' });
    expect(out).toEqual([
      { parcelId: '10-10-15-281-005', address: '40555 Utica Road', zoning: 'R-60', use: 'GOVERNMENTAL', acreage: 21.44, frontageFt: null, lon: -83.03, lat: 42.58 },
    ]);
    const qs = new URL(requested).searchParams;
    expect(qs.get('outFields')).toBe('parcel_id,address,zoning_primary');
    expect(qs.get('where')).toBe("property_address_number = 40555 AND property_address_street = 'UTICA'");
    expect(requested).not.toMatch(/owner/i);
  });
});
