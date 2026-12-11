import { parsePlaces, type Place } from '../../features/places/places';

export const defaultGeocoderUrl = 'https://photon.komoot.io';

export type Fetcher = (url: string, init: { signal: AbortSignal }) => Promise<Response>;

export const geocoderUrl = (env: Readonly<Record<string, string | undefined>>): string => {
  const value = env.GEOCODER_URL?.trim();
  return value === undefined || value === '' ? defaultGeocoderUrl : value.replace(/\/+$/, '');
};

export const findPlaces = async (
  query: string,
  base: string,
  fetcher: Fetcher = fetch,
): Promise<Place[]> => {
  const url = `${base}/api/?${new URLSearchParams({ q: query, limit: '6' }).toString()}`;
  try {
    const response = await fetcher(url, { signal: AbortSignal.timeout(4000) });
    return response.ok ? parsePlaces(await response.json()) : [];
  } catch {
    return [];
  }
};
