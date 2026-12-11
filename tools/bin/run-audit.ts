import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import {
  evaluateAudit,
  type AuditEvaluation,
  type AuditException,
  type RawAuditReport,
} from '../src/audit.ts';

export const runAudit = (): AuditEvaluation => {
  const result = spawnSync('pnpm', ['audit', '--json'], { encoding: 'utf8' });
  if (result.stdout.trim() === '') {
    throw new Error(`pnpm audit produced no output: ${result.stderr}`);
  }
  const exceptions = JSON.parse(
    readFileSync('security/audit-exceptions.json', 'utf8'),
  ) as AuditException[];
  return evaluateAudit(JSON.parse(result.stdout) as RawAuditReport, exceptions, new Date());
};
