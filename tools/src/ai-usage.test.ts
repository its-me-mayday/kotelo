import { describe, expect, it } from 'vitest';
import {
  cacheRate,
  formatTokens,
  formatUsd,
  parseEnvLines,
  summarizeAiUsage,
  usageRequest,
  type AiUsageRow,
} from './ai-usage.ts';

const row = (overrides: Partial<AiUsageRow> = {}): AiUsageRow => ({
  created_at: '2026-12-11T10:00:00Z',
  provider: 'deepseek',
  model: 'deepseek-flash',
  purpose: 'read_document',
  outcome: 'ok',
  cached_input_tokens: 600,
  uncached_input_tokens: 400,
  output_tokens: 100,
  cost_usd: '0.00012',
  peak: false,
  duration_ms: 1200,
  ...overrides,
});

describe('summarizeAiUsage', () => {
  it('adds up tokens, costs and failures', () => {
    const summary = summarizeAiUsage([
      row(),
      row({ created_at: '2026-12-12T09:00:00Z', outcome: 'failed', cost_usd: 0.00008, peak: true }),
      row({ model: 'deepseek-v4-pro', cost_usd: null }),
    ]);

    expect(summary.totals).toEqual({
      calls: 3,
      failed: 1,
      cachedInput: 1800,
      uncachedInput: 1200,
      output: 300,
      costUsd: 0.0002,
      unpriced: 1,
      peakCalls: 1,
      durationMs: 3600,
    });
    expect(summary.models.map((model) => [model.model, model.calls])).toEqual([
      ['deepseek-flash', 2],
      ['deepseek-v4-pro', 1],
    ]);
    expect(summary.days).toEqual([
      { day: '2026-12-11', calls: 2, costUsd: 0.00012 },
      { day: '2026-12-12', calls: 1, costUsd: 0.00008 },
    ]);
    expect(summary.recent[0]?.created_at).toBe('2026-12-12T09:00:00Z');
  });

  it('ignores unreadable costs and keeps the latest calls only', () => {
    const summary = summarizeAiUsage([row({ cost_usd: 'n/a' }), row(), row()], 2);
    expect(summary.totals.unpriced).toBe(1);
    expect(summary.recent).toHaveLength(2);
    expect(summarizeAiUsage([]).totals.calls).toBe(0);
  });
});

describe('formatting', () => {
  it('shows how much input came from the cache', () => {
    expect(cacheRate(summarizeAiUsage([row()]).totals)).toBe(60);
    expect(cacheRate(summarizeAiUsage([]).totals)).toBe(0);
  });

  it('prints tiny dollar amounts and token counts readably', () => {
    expect(formatUsd(0)).toBe('$0');
    expect(formatUsd(0.00011292)).toBe('$0.000113');
    expect(formatUsd(1.5)).toBe('$1.5000');
    expect(formatTokens(950)).toBe('950');
    expect(formatTokens(12_345)).toBe('12.3k');
    expect(formatTokens(2_500_000)).toBe('2.50M');
  });
});

describe('database access', () => {
  it('reads the supabase status output', () => {
    const env = parseEnvLines(
      'API_URL="http://127.0.0.1:54321"\nSECRET_KEY="sb_secret_x"\nnoise\n',
    );
    expect(env.get('API_URL')).toBe('http://127.0.0.1:54321');
    expect(env.get('SECRET_KEY')).toBe('sb_secret_x');
    expect(env.size).toBe(2);
  });

  it('asks only for the usage columns, newest first', () => {
    const request = usageRequest('http://127.0.0.1:54321/', 'key');
    expect(request.url).toBe(
      'http://127.0.0.1:54321/rest/v1/ai_usage?select=created_at,provider,model,purpose,outcome,cached_input_tokens,uncached_input_tokens,output_tokens,cost_usd,peak,duration_ms&order=created_at.desc&limit=5000',
    );
    expect(request.headers).toEqual({ apikey: 'key', Authorization: 'Bearer key' });
  });
});
