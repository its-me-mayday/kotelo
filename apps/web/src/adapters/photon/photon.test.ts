import { describe, expect, it } from 'vitest';
import { defaultGeocoderUrl, findPlaces, geocoderUrl, type Fetcher } from './photon';

const body = {
  features: [
    {
      geometry: { coordinates: [9.19, 45.46] },
      properties: {
        osm_type: 'N',
        osm_id: 1,
        street: 'Via dei Mille',
        housenumber: '12',
        city: 'Milano',
        country: 'Italia',
      },
    },
  ],
};

const answering =
  (response: Response | Error, seen: string[] = []): Fetcher =>
  (url) => {
    seen.push(url);
    return response instanceof Error ? Promise.reject(response) : Promise.resolve(response);
  };

describe('geocoderUrl', () => {
  it('uses the public Photon unless configured', () => {
    expect(geocoderUrl({})).toBe(defaultGeocoderUrl);
    expect(geocoderUrl({ GEOCODER_URL: '  ' })).toBe(defaultGeocoderUrl);
    expect(geocoderUrl({ GEOCODER_URL: 'https://photon.example.org/' })).toBe(
      'https://photon.example.org',
    );
  });
});

describe('findPlaces', () => {
  it('asks the geocoder and returns the places found', async () => {
    const seen: string[] = [];
    const places = await findPlaces(
      'via dei mille 12',
      'https://p.example',
      answering(Response.json(body), seen),
    );
    expect(seen).toEqual(['https://p.example/api/?q=via+dei+mille+12&limit=6']);
    expect(places).toEqual([
      {
        ref: 'osm:N:1',
        label: 'Via dei Mille 12, Milano, Italia',
        latitude: 45.46,
        longitude: 9.19,
      },
    ]);
  });

  it('finds nothing when the service refuses or is down', async () => {
    expect(
      await findPlaces('x', 'https://p.example', answering(new Response('no', { status: 503 }))),
    ).toEqual([]);
    expect(await findPlaces('x', 'https://p.example', answering(new Error('offline')))).toEqual([]);
  });
});
