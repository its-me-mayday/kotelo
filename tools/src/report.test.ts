import { describe, expect, it } from 'vitest';
import { renderReport, type QualityReport } from './report.ts';

const baseReport: QualityReport = {
  generatedAt: '2026-12-11T15:00:00.000Z',
  installedPackages: 174,
  packages: [
    {
      name: '@kotelo/domain',
      directory: 'packages/domain',
      externalDependencies: ['vitest'],
      coverage: { lines: 100, statements: 100, functions: 100, branches: 92.5 },
      coverageLink: 'coverage/packages-domain/index.html',
    },
    {
      name: '@kotelo/config',
      directory: 'packages/config',
      externalDependencies: [],
      coverage: undefined,
      coverageLink: undefined,
    },
  ],
  audit: {
    findings: [],
    blocking: [],
    counts: { info: 0, low: 0, moderate: 0, high: 0, critical: 0 },
  },
};

describe('renderReport', () => {
  it('renders a complete html document', () => {
    const html = renderReport(baseReport);

    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<html lang="en">');
  });

  it('shows each package with its coverage and dependencies', () => {
    const html = renderReport(baseReport);

    expect(html).toContain('@kotelo/domain');
    expect(html).toContain('92.5%');
    expect(html).toContain('href="coverage/packages-domain/index.html"');
    expect(html).toContain('no tests');
  });

  it('shows a passing status when nothing blocks', () => {
    expect(renderReport(baseReport)).toContain('No vulnerabilities above medium');
  });

  it('lists findings and marks the blocking status', () => {
    const finding = {
      id: 7,
      module: 'bad<lib>',
      severity: 'high' as const,
      title: 'Remote code execution',
      url: 'https://example.com/7',
      cves: ['CVE-2026-7'],
      importers: ['packages/domain'],
      excepted: false,
    };
    const html = renderReport({
      ...baseReport,
      audit: {
        findings: [finding],
        blocking: [finding],
        counts: { info: 0, low: 0, moderate: 0, high: 1, critical: 0 },
      },
    });

    expect(html).toContain('1 vulnerability above medium');
    expect(html).toContain('bad&lt;lib&gt;');
    expect(html).toContain('CVE-2026-7');
  });

  it('marks excepted findings', () => {
    const finding = {
      id: 8,
      module: 'tiny',
      severity: 'high' as const,
      title: 'Issue',
      url: 'https://example.com/8',
      cves: [],
      importers: ['tools'],
      excepted: true,
    };
    const html = renderReport({
      ...baseReport,
      audit: { ...baseReport.audit, findings: [finding] },
    });

    expect(html).toContain('excepted');
  });
});
