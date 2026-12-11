import { describe, expect, it } from 'vitest';
import { readHomeForm } from './home-draft';

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.set(name, value);
  });
  return data;
};

const milan = { placeRef: 'osm:N:123', latitude: '45.464211', longitude: '9.191383' };

describe('readHomeForm', () => {
  it('reads a name and an address anchored to a real place', () => {
    expect(
      readHomeForm(form({ name: '  Casa   al mare ', address: 'Lungomare 3, Alassio', ...milan })),
    ).toEqual({
      ok: true,
      home: {
        name: 'Casa al mare',
        address: 'Lungomare 3, Alassio',
        place: { ref: 'osm:N:123', latitude: 45.464211, longitude: 9.191383 },
      },
    });
  });

  it('keeps the address optional', () => {
    expect(readHomeForm(form({ name: 'Casa' }))).toEqual({
      ok: true,
      home: { name: 'Casa', address: null, place: null },
    });
    expect(readHomeForm(form({ name: 'Casa', address: ' ', ...milan }))).toMatchObject({
      ok: true,
      home: { address: null, place: null },
    });
  });

  it('refuses an address that was not picked from the places found', () => {
    const unverified = { ok: false, errors: { address: 'unverified' } };
    expect(readHomeForm(form({ name: 'Casa', address: 'Via inventata 1' }))).toEqual(unverified);
    for (const bad of [
      { placeRef: 'x' },
      { placeRef: 'osm:N:12; drop' },
      { latitude: '' },
      { longitude: '' },
      { latitude: 'nord' },
      { latitude: '95' },
      { longitude: '181' },
    ]) {
      expect(readHomeForm(form({ name: 'Casa', address: 'Via Roma 1', ...milan, ...bad }))).toEqual(
        unverified,
      );
    }
  });

  it('asks for a name and short values', () => {
    expect(readHomeForm(form({ name: ' ' }))).toEqual({ ok: false, errors: { name: 'required' } });
    expect(readHomeForm(form({ name: 'x'.repeat(81), address: 'y'.repeat(201) }))).toEqual({
      ok: false,
      errors: { name: 'tooLong', address: 'tooLong' },
    });
  });
});
