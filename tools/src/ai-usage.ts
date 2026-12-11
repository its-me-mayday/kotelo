export interface AiUsageRow {
  readonly created_at: string;
  readonly provider: string;
  readonly model: string;
  readonly purpose: string;
  readonly outcome: string;
  readonly cached_input_tokens: number;
  readonly uncached_input_tokens: number;
  readonly output_tokens: number;
  readonly cost_usd: number | string | null;
  readonly peak: boolean;
  readonly duration_ms: number;
}

export interface AiTotals {
  readonly calls: number;
  readonly failed: number;
  readonly cachedInput: number;
  readonly uncachedInput: number;
  readonly output: number;
  readonly costUsd: number;
  readonly unpriced: number;
  readonly peakCalls: number;
  readonly durationMs: number;
}

export interface AiModelSummary extends AiTotals {
  readonly provider: string;
  readonly model: string;
}

export interface AiDaySummary {
  readonly day: string;
  readonly calls: number;
  readonly costUsd: number;
}

export interface AiUsageSummary {
  readonly totals: AiTotals;
  readonly models: readonly AiModelSummary[];
  readonly days: readonly AiDaySummary[];
  readonly recent: readonly AiUsageRow[];
}

export type AiUsageSource =
  | { readonly status: 'ok'; readonly rows: readonly AiUsageRow[] }
  | { readonly status: 'unavailable'; readonly reason: string };

const empty: AiTotals = {
  calls: 0,
  failed: 0,
  cachedInput: 0,
  uncachedInput: 0,
  output: 0,
  costUsd: 0,
  unpriced: 0,
  peakCalls: 0,
  durationMs: 0,
};

const cost = (row: AiUsageRow): number | null => {
  if (row.cost_usd === null) {
    return null;
  }
  const value = Number(row.cost_usd);
  return Number.isFinite(value) ? value : null;
};

const add = (totals: AiTotals, row: AiUsageRow): AiTotals => {
  const price = cost(row);
  return {
    calls: totals.calls + 1,
    failed: totals.failed + (row.outcome === 'ok' ? 0 : 1),
    cachedInput: totals.cachedInput + row.cached_input_tokens,
    uncachedInput: totals.uncachedInput + row.uncached_input_tokens,
    output: totals.output + row.output_tokens,
    costUsd: totals.costUsd + (price ?? 0),
    unpriced: totals.unpriced + (price === null ? 1 : 0),
    peakCalls: totals.peakCalls + (row.peak ? 1 : 0),
    durationMs: totals.durationMs + row.duration_ms,
  };
};

export const summarizeAiUsage = (rows: readonly AiUsageRow[], recent = 10): AiUsageSummary => {
  const models = new Map<string, AiModelSummary>();
  const days = new Map<string, AiDaySummary>();
  for (const row of rows) {
    const key = `${row.provider}/${row.model}`;
    const model = models.get(key) ?? { ...empty, provider: row.provider, model: row.model };
    models.set(key, { ...model, ...add(model, row) });
    const day = row.created_at.slice(0, 10);
    const daily = days.get(day) ?? { day, calls: 0, costUsd: 0 };
    days.set(day, { day, calls: daily.calls + 1, costUsd: daily.costUsd + (cost(row) ?? 0) });
  }
  return {
    totals: rows.reduce(add, empty),
    models: [...models.values()].sort((a, b) => b.costUsd - a.costUsd),
    days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
    recent: [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, recent),
  };
};

export const cacheRate = (totals: AiTotals): number => {
  const input = totals.cachedInput + totals.uncachedInput;
  return input === 0 ? 0 : (totals.cachedInput / input) * 100;
};

export const formatUsd = (value: number): string => {
  if (value === 0) {
    return '$0';
  }
  if (value < 0.01) {
    return `$${value.toFixed(6)}`;
  }
  return `$${value.toFixed(4)}`;
};

export const formatTokens = (value: number): string =>
  value >= 1_000_000
    ? `${(value / 1_000_000).toFixed(2)}M`
    : value >= 1000
      ? `${(value / 1000).toFixed(1)}k`
      : String(value);

export const parseEnvLines = (text: string): ReadonlyMap<string, string> =>
  new Map(
    text
      .split('\n')
      .map((line) => /^([A-Z0-9_]+)="?(.*?)"?$/.exec(line.trim()))
      .filter((match) => match !== null)
      .map((match) => [match[1] ?? '', match[2] ?? ''] as const),
  );

export const usageColumns = [
  'created_at',
  'provider',
  'model',
  'purpose',
  'outcome',
  'cached_input_tokens',
  'uncached_input_tokens',
  'output_tokens',
  'cost_usd',
  'peak',
  'duration_ms',
] as const;

export const usageRequest = (
  baseUrl: string,
  key: string,
): { readonly url: string; readonly headers: Readonly<Record<string, string>> } => ({
  url: `${baseUrl.replace(/\/$/, '')}/rest/v1/ai_usage?select=${usageColumns.join(',')}&order=created_at.desc&limit=5000`,
  headers: { apikey: key, Authorization: `Bearer ${key}` },
});
