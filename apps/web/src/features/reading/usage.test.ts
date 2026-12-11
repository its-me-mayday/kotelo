import { describe, expect, it } from 'vitest';
import { costUsd, isPeak, readTokenUsage } from './usage';

describe('isPeak', () => {
  it('follows the deepseek weekday peak hours in utc', () => {
    expect(isPeak(new Date('2026-12-10T01:30:00Z'))).toBe(true);
    expect(isPeak(new Date('2026-12-10T08:59:00Z'))).toBe(true);
    expect(isPeak(new Date('2026-12-10T04:00:00Z'))).toBe(false);
    expect(isPeak(new Date('2026-12-10T10:00:00Z'))).toBe(false);
    expect(isPeak(new Date('2026-12-12T07:00:00Z'))).toBe(false);
  });
});

describe('readTokenUsage', () => {
  it('splits cached and uncached input', () => {
    expect(
      readTokenUsage({
        prompt_tokens: 900,
        prompt_cache_hit_tokens: 640,
        prompt_cache_miss_tokens: 260,
        completion_tokens: 120,
      }),
    ).toEqual({ cachedInput: 640, uncachedInput: 260, output: 120 });
  });

  it('copes with partial or missing usage', () => {
    expect(readTokenUsage({ prompt_tokens: 50, completion_tokens: 5 })).toEqual({
      cachedInput: 0,
      uncachedInput: 50,
      output: 5,
    });
    expect(readTokenUsage(null)).toEqual({ cachedInput: 0, uncachedInput: 0, output: 0 });
    expect(readTokenUsage({ prompt_tokens: -3, completion_tokens: 1.5 })).toEqual({
      cachedInput: 0,
      uncachedInput: 0,
      output: 0,
    });
  });
});

describe('costUsd', () => {
  const usage = { cachedInput: 1_000_000, uncachedInput: 1_000_000, output: 1_000_000 };
  const offPeak = new Date('2026-12-12T12:00:00Z');

  it('prices tokens off peak and doubles at peak', () => {
    expect(costUsd(usage, 'deepseek-flash', offPeak)).toBeCloseTo(0.753, 9);
    expect(costUsd(usage, 'deepseek-flash', new Date('2026-12-10T07:00:00Z'))).toBeCloseTo(
      1.506,
      9,
    );
  });

  it('prices a typical reading in fractions of a cent', () => {
    expect(
      costUsd({ cachedInput: 0, uncachedInput: 87, output: 35 }, 'deepseek-flash', offPeak),
    ).toBeCloseTo(0.00003405, 9);
  });

  it('does not guess the price of unknown models', () => {
    expect(costUsd(usage, 'mystery', offPeak)).toBeNull();
  });
});
