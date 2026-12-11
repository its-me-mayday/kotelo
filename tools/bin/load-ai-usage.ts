import { spawnSync } from 'node:child_process';
import {
  parseEnvLines,
  usageRequest,
  type AiUsageRow,
  type AiUsageSource,
} from '../src/ai-usage.ts';

const connection = (): { url: string; key: string } | null => {
  const url = process.env.REPORT_SUPABASE_URL;
  const key = process.env.REPORT_SUPABASE_SECRET_KEY;
  if (url !== undefined && key !== undefined) {
    return { url, key };
  }
  const status = spawnSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8' });
  const env = parseEnvLines(status.stdout);
  const localUrl = env.get('API_URL');
  const localKey = env.get('SECRET_KEY') ?? env.get('SERVICE_ROLE_KEY');
  return localUrl === undefined || localKey === undefined ? null : { url: localUrl, key: localKey };
};

export const loadAiUsage = async (): Promise<AiUsageSource> => {
  const target = connection();
  if (target === null) {
    return { status: 'unavailable', reason: 'no database connection configured' };
  }
  const request = usageRequest(target.url, target.key);
  try {
    const response = await fetch(request.url, { headers: request.headers });
    if (!response.ok) {
      return { status: 'unavailable', reason: `database answered ${String(response.status)}` };
    }
    return { status: 'ok', rows: (await response.json()) as AiUsageRow[] };
  } catch {
    return { status: 'unavailable', reason: 'database not reachable' };
  }
};
