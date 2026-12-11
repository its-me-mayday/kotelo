export interface TokenUsage {
  readonly cachedInput: number;
  readonly uncachedInput: number;
  readonly output: number;
}

export interface Price {
  readonly cachedInput: number;
  readonly uncachedInput: number;
  readonly output: number;
}

export const offPeakPrices: Readonly<Record<string, Price>> = {
  'deepseek-flash': { cachedInput: 0.003, uncachedInput: 0.15, output: 0.6 },
  'deepseek-v4-pro': { cachedInput: 0.022, uncachedInput: 0.66, output: 1.98 },
};

const peakHours = new Set([1, 2, 3, 6, 7, 8, 9]);

export const isPeak = (at: Date): boolean => {
  const day = at.getUTCDay();
  return day !== 0 && day !== 6 && peakHours.has(at.getUTCHours());
};

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;

export const readTokenUsage = (raw: unknown): TokenUsage => {
  const usage = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const cachedInput = count(usage.prompt_cache_hit_tokens);
  const uncachedInput =
    usage.prompt_cache_miss_tokens === undefined
      ? Math.max(count(usage.prompt_tokens) - cachedInput, 0)
      : count(usage.prompt_cache_miss_tokens);
  return { cachedInput, uncachedInput, output: count(usage.completion_tokens) };
};

export const costUsd = (usage: TokenUsage, model: string, at: Date): number | null => {
  const price = offPeakPrices[model];
  if (price === undefined) {
    return null;
  }
  const factor = isPeak(at) ? 2 : 1;
  const microUsd =
    usage.cachedInput * price.cachedInput +
    usage.uncachedInput * price.uncachedInput +
    usage.output * price.output;
  return Math.round(microUsd * factor * 1000) / 1e9;
};

export interface UsageRecord {
  readonly provider: string;
  readonly model: string;
  readonly purpose: 'read_document' | 'answer_question';
  readonly outcome: 'ok' | 'declined' | 'failed';
  readonly tokens: TokenUsage;
  readonly costUsd: number | null;
  readonly peak: boolean;
  readonly durationMs: number;
}
