'use server';

import { loadViewer } from '../../../adapters/supabase/readers';
import { findPlaces, geocoderUrl } from '../../../adapters/photon/photon';
import { readPlaceQuery, type Place } from '../../../features/places/places';

export async function searchPlaces(query: string): Promise<Place[]> {
  const viewer = await loadViewer();
  const text = readPlaceQuery(query);
  if (viewer === null || text === null) {
    return [];
  }
  return findPlaces(text, geocoderUrl(process.env));
}
