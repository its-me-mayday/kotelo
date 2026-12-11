import { describe, expect, it } from 'vitest';
import { aiSection, renderReport, type QualityReport } from './report.ts';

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
  ai: { status: 'ok', rows: [] },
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

describe('aiSection', () => {
  const reading = {
    created_at: '2026-12-11T15:40:00Z',
    provider: 'deepseek',
    model: 'deepseek-flash',
    purpose: 'read_document',
    outcome: 'ok',
    cached_input_tokens: 256,
    uncached_input_tokens: 390,
    output_tokens: 65,
    cost_usd: '0.000098268',
    peak: false,
    duration_ms: 1646,
  };

  it('explains why there is no data', () => {
    expect(aiSection({ status: 'unavailable', reason: 'database <offline>' })).toContain(
      'No usage data: database &lt;offline&gt;',
    );
    expect(renderReport(baseReport)).toContain('Oiva has not read any document yet.');
  });

  it('shows spending, cache use and the latest readings', () => {
    const html = aiSection({
      status: 'ok',
      rows: [
        reading,
        { ...reading, outcome: 'failed', cost_usd: null, peak: true, model: 'mystery' },
      ],
    });
    expect(html).toContain('$0.000098</strong>total spent');
    expect(html).toContain('40%</strong>input from cache');
    expect(html).toContain('1 readings with an unknown price');
    expect(html).toContain('<code>deepseek/deepseek-flash</code>');
    expect(html).toContain('2026-12-11 15:40');
    expect(html).toContain('n/a <span class="muted">peak</span>');
    expect(html).toContain('1.6s');
  });
});
