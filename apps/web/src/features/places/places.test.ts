import { describe, expect, it } from 'vitest';
import { labelOf, mapLink, parsePlaces, readPlaceQuery } from './places';

const feature = (properties: Record<string, unknown>, coordinates: unknown = [9.19, 45.46]) => ({
  geometry: { coordinates },
  properties,
});

const milan = {
  osm_type: 'N',
  osm_id: 123,
  street: 'Via dei Mille',
  housenumber: '12',
  postcode: '20129',
  city: 'Milano',
  state: 'Lombardia',
  country: 'Italia',
};

describe('labelOf', () => {
  it('writes street, number, postcode, city, region and country', () => {
    expect(labelOf(milan)).toBe('Via dei Mille 12, 20129 Milano, Lombardia, Italia');
  });

  it('copes with missing parts and refuses what is too vague', () => {
    expect(labelOf({ name: 'Via Roma', town: 'Molfetta', country: 'Italia' })).toBe(
      'Via Roma, Molfetta, Italia',
    );
    expect(labelOf({ street: 'Via Roma', village: 'Bitonto' })).toBe('Via Roma, Bitonto');
    expect(labelOf({ city: 'Milano', country: 'Italia' })).toBeNull();
    expect(labelOf({ street: 'Via Roma' })).toBeNull();
  });
});

describe('parsePlaces', () => {
  it('turns the answer into places with a stable reference', () => {
    expect(parsePlaces({ features: [feature(milan)] })).toEqual([
      {
        ref: 'osm:N:123',
        label: 'Via dei Mille 12, 20129 Milano, Lombardia, Italia',
        latitude: 45.46,
        longitude: 9.19,
      },
    ]);
  });

  it('drops duplicates, broken entries and impossible coordinates', () => {
    const places = parsePlaces({
      features: [
        feature(milan),
        feature({ ...milan, osm_id: 124 }),
        feature({ ...milan, osm_id: '999', housenumber: '14' }),
        feature({ ...milan, osm_id: 5, housenumber: '16' }, [9.2]),
        feature({ ...milan, osm_id: 6, housenumber: '18' }, [9.2, 95]),
        feature({ ...milan, osm_id: 7, housenumber: '20' }, [190, 45]),
        feature({ ...milan, osm_id: 8, housenumber: '22' }, 'x'),
        feature({ ...milan, osm_id: undefined, housenumber: '24' }),
        feature({ ...milan, osm_type: 3, housenumber: '26' }),
        feature({ city: 'Milano' }),
        null,
        { geometry: {} },
        { properties: {} },
      ],
    });
    expect(places.map((place) => place.ref)).toEqual(['osm:N:123', 'osm:N:999']);
  });

  it('copes with anything else', () => {
    expect(parsePlaces(null)).toEqual([]);
    expect(parsePlaces({})).toEqual([]);
    expect(parsePlaces({ features: 'x' })).toEqual([]);
  });
});

describe('readPlaceQuery', () => {
  it('asks for at least three characters and not too many', () => {
    expect(readPlaceQuery('  Via   dei  Mille ')).toBe('Via dei Mille');
    expect(readPlaceQuery('Vi')).toBeNull();
    expect(readPlaceQuery('x'.repeat(121))).toBeNull();
    expect(readPlaceQuery(undefined)).toBeNull();
  });
});

describe('mapLink', () => {
  it('points at the place on OpenStreetMap', () => {
    expect(mapLink(45.464211, 9.191383)).toBe(
      'https://www.openstreetmap.org/?mlat=45.464211&mlon=9.191383#map=18/45.464211/9.191383',
    );
  });
});
