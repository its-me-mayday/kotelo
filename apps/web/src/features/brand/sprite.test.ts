import { describe, expect, it } from 'vitest';
import { oivaEyelidRows, oivaPalette, oivaRows, toPixelRuns } from './sprite';

describe('toPixelRuns', () => {
  const palette = { a: '#111', b: '#222' };

  it('merges neighbouring pixels of the same colour into one run', () => {
    expect(toPixelRuns(['aab'], palette)).toEqual([
      { x: 0, y: 0, width: 2, color: '#111' },
      { x: 2, y: 0, width: 1, color: '#222' },
    ]);
  });

  it('skips transparent pixels and keeps row positions', () => {
    expect(toPixelRuns(['..', '.a'], palette)).toEqual([{ x: 1, y: 1, width: 1, color: '#111' }]);
  });
});

describe('oiva sprite', () => {
  it('is a square grid', () => {
    expect(oivaRows.every((row) => row.length === oivaRows.length)).toBe(true);
  });

  it('has an eyelid that covers exactly the eyes', () => {
    const eyes = toPixelRuns(oivaRows, { W: 'eye', K: 'eye' }).flatMap((run) =>
      Array.from({ length: run.width }, (_, index) => `${String(run.x + index)},${String(run.y)}`),
    );
    const lids = toPixelRuns(oivaEyelidRows, oivaPalette).flatMap((run) =>
      Array.from({ length: run.width }, (_, index) => `${String(run.x + index)},${String(run.y)}`),
    );
    expect(lids.sort()).toEqual(eyes.sort());
  });

  it('uses only colours from its palette', () => {
    const used = new Set(oivaRows.join('').replaceAll('.', ''));
    expect([...used].every((symbol) => symbol in oivaPalette)).toBe(true);
  });
});
