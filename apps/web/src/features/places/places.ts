export interface Place {
  readonly ref: string;
  readonly label: string;
  readonly latitude: number;
  readonly longitude: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

export const labelOf = (properties: Record<string, unknown>): string | null => {
  const street = text(properties.street) ?? text(properties.name);
  const number = text(properties.housenumber);
  const first = street === null ? null : number === null ? street : `${street} ${number}`;
  const city = text(properties.city) ?? text(properties.town) ?? text(properties.village);
  const locality = [text(properties.postcode), city].filter((part) => part !== null).join(' ');
  const region = text(properties.state);
  const country = text(properties.country);
  const parts = [first, locality === '' ? null : locality, region, country].filter(
    (part) => part !== null,
  );
  return first === null || parts.length < 2 ? null : parts.join(', ').slice(0, 200);
};

export const parsePlaces = (body: unknown): Place[] => {
  if (!isRecord(body) || !Array.isArray(body.features)) {
    return [];
  }
  const places: Place[] = [];
  for (const feature of body.features as unknown[]) {
    if (!isRecord(feature) || !isRecord(feature.properties) || !isRecord(feature.geometry)) {
      continue;
    }
    const coordinates = feature.geometry.coordinates;
    const [longitude, latitude] = Array.isArray(coordinates) ? (coordinates as unknown[]) : [];
    const { osm_type: type, osm_id: id } = feature.properties;
    const label = labelOf(feature.properties);
    if (
      label === null ||
      typeof latitude !== 'number' ||
      typeof longitude !== 'number' ||
      Math.abs(latitude) > 90 ||
      Math.abs(longitude) > 180 ||
      typeof type !== 'string' ||
      (typeof id !== 'number' && typeof id !== 'string')
    ) {
      continue;
    }
    const ref = `osm:${type}:${String(id)}`;
    if (!places.some((place) => place.ref === ref || place.label === label)) {
      places.push({ ref, label, latitude, longitude });
    }
  }
  return places;
};

export const minimumQuery = 3;

export const readPlaceQuery = (value: unknown): string | null => {
  const query = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  return query.length < minimumQuery || query.length > 120 ? null : query;
};

export const mapLink = (latitude: number, longitude: number): string =>
  `https://www.openstreetmap.org/?mlat=${latitude.toFixed(6)}&mlon=${longitude.toFixed(6)}#map=18/${latitude.toFixed(6)}/${longitude.toFixed(6)}`;
