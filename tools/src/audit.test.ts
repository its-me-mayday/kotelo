import { describe, expect, it } from 'vitest';
import { evaluateAudit, type AuditException, type RawAuditReport } from './audit.ts';

const report: RawAuditReport = {
  advisories: {
    '1001': {
      id: 1001,
      module_name: 'left-pad',
      severity: 'high',
      title: 'Prototype pollution',
      url: 'https://example.com/1001',
      cves: ['CVE-2026-0001'],
      findings: [{ version: '1.0.0', paths: ['packages__domain>vitest>left-pad', '.>left-pad'] }],
    },
    '1002': {
      id: 1002,
      module_name: 'tiny',
      severity: 'moderate',
      title: 'Regular expression denial of service',
      url: 'https://example.com/1002',
      cves: [],
      findings: [{ version: '2.0.0', paths: ['tools>eslint>tiny'] }],
    },
  },
};

const today = new Date('2026-12-11');

describe('evaluateAudit', () => {
  it('maps advisories to findings with the affected workspace packages', () => {
    const result = evaluateAudit(report, [], today);

    expect(result.findings).toEqual([
      {
        id: 1001,
        module: 'left-pad',
        severity: 'high',
        title: 'Prototype pollution',
        url: 'https://example.com/1001',
        cves: ['CVE-2026-0001'],
        importers: ['packages/domain', '.'],
        excepted: false,
      },
      {
        id: 1002,
        module: 'tiny',
        severity: 'moderate',
        title: 'Regular expression denial of service',
        url: 'https://example.com/1002',
        cves: [],
        importers: ['tools'],
        excepted: false,
      },
    ]);
  });

  it('blocks findings above medium severity', () => {
    const result = evaluateAudit(report, [], today);

    expect(result.blocking.map((finding) => finding.id)).toEqual([1001]);
  });

  it('counts findings by severity', () => {
    const result = evaluateAudit(report, [], today);

    expect(result.counts).toEqual({ info: 0, low: 0, moderate: 1, high: 1, critical: 0 });
  });

  it('does not block a finding covered by a valid exception', () => {
    const exceptions: AuditException[] = [
      { id: 1001, reason: 'dev only, no fix available', expires: '2027-01-31' },
    ];

    const result = evaluateAudit(report, exceptions, today);

    expect(result.blocking).toEqual([]);
    expect(result.findings[0]?.excepted).toBe(true);
  });

  it('blocks a finding whose exception has expired', () => {
    const exceptions: AuditException[] = [{ id: 1001, reason: 'dev only', expires: '2026-12-01' }];

    expect(evaluateAudit(report, exceptions, today).blocking).toHaveLength(1);
  });

  it('handles a report without advisories', () => {
    expect(evaluateAudit({}, [], today).findings).toEqual([]);
  });
});
