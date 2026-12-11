import { beforeEach, describe, expect, it, vi } from 'vitest';

interface State {
  viewer: { userId: string } | null;
  asked: string[];
}

const state = vi.hoisted((): State => ({ viewer: null, asked: [] }));

vi.mock('../../../adapters/supabase/readers', () => ({
  loadViewer: () => Promise.resolve(state.viewer),
}));

vi.mock('../../../adapters/photon/photon', () => ({
  geocoderUrl: () => 'https://p.example',
  findPlaces: (query: string, base: string) => {
    state.asked.push(`${base} ${query}`);
    return Promise.resolve([
      { ref: 'osm:N:1', label: 'Via Roma, Molfetta', latitude: 41, longitude: 16 },
    ]);
  },
}));

const { searchPlaces } = await import('./place-actions');

describe('searchPlaces', () => {
  beforeEach(() => {
    state.viewer = { userId: 'u1' };
    state.asked.length = 0;
  });

  it('looks places up for a signed in person', async () => {
    expect(await searchPlaces('  via   roma ')).toHaveLength(1);
    expect(state.asked).toEqual(['https://p.example via roma']);
  });

  it('sends nothing out for anonymous visitors or short text', async () => {
    expect(await searchPlaces('vi')).toEqual([]);
    state.viewer = null;
    expect(await searchPlaces('via roma')).toEqual([]);
    expect(state.asked).toEqual([]);
  });
});
