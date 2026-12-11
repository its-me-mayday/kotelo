import {
  cacheRate,
  formatTokens,
  formatUsd,
  summarizeAiUsage,
  type AiUsageRow,
  type AiUsageSource,
} from './ai-usage.ts';
import type { AuditEvaluation, AuditFinding } from './audit.ts';

export interface CoverageSummary {
  readonly lines: number;
  readonly statements: number;
  readonly functions: number;
  readonly branches: number;
}

export interface PackageQuality {
  readonly name: string;
  readonly directory: string;
  readonly externalDependencies: readonly string[];
  readonly coverage: CoverageSummary | undefined;
  readonly coverageLink: string | undefined;
}

export interface QualityReport {
  readonly generatedAt: string;
  readonly installedPackages: number;
  readonly packages: readonly PackageQuality[];
  readonly audit: AuditEvaluation;
  readonly ai: AiUsageSource;
}

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const percent = (value: number): string => `${String(Math.round(value * 10) / 10)}%`;

const meter = (label: string, value: number): string => `
  <div class="meter" style="--value:${String(value)}">
    <span>${label}</span><strong>${percent(value)}</strong>
    <i></i>
  </div>`;

const packageCard = (quality: PackageQuality, index: number): string => {
  const coverage =
    quality.coverage === undefined
      ? '<p class="muted">no tests: configuration only</p>'
      : [
          meter('lines', quality.coverage.lines),
          meter('branches', quality.coverage.branches),
          meter('functions', quality.coverage.functions),
        ].join('');
  const link =
    quality.coverageLink === undefined
      ? ''
      : `<a href="${escapeHtml(quality.coverageLink)}">open coverage →</a>`;
  const dependencies =
    quality.externalDependencies.length === 0
      ? '<span class="muted">none</span>'
      : quality.externalDependencies.map((name) => `<code>${escapeHtml(name)}</code>`).join(' ');
  return `
  <article class="card" style="--delay:${String(index * 70)}ms">
    <header><h3>${escapeHtml(quality.name)}</h3><span class="muted">${escapeHtml(quality.directory)}</span></header>
    ${coverage}
    <p class="deps"><span>direct dependencies</span>${dependencies}</p>
    ${link}
  </article>`;
};

const findingRow = (finding: AuditFinding): string => `
  <tr class="${finding.excepted ? 'excepted' : finding.severity}">
    <td><span class="badge">${finding.severity}</span>${finding.excepted ? ' <span class="muted">excepted</span>' : ''}</td>
    <td><code>${escapeHtml(finding.module)}</code></td>
    <td><a href="${escapeHtml(finding.url)}">${escapeHtml(finding.title)}</a></td>
    <td>${finding.cves.map(escapeHtml).join(', ')}</td>
    <td>${finding.importers.map(escapeHtml).join(', ')}</td>
  </tr>`;

const auditSection = (audit: AuditEvaluation): string => {
  const blocking = audit.blocking.length;
  const status =
    blocking === 0
      ? '<p class="status ok">No vulnerabilities above medium</p>'
      : `<p class="status ko">${String(blocking)} ${blocking === 1 ? 'vulnerability' : 'vulnerabilities'} above medium</p>`;
  const counts = Object.entries(audit.counts)
    .map(([severity, count]) => `<li><strong>${String(count)}</strong>${severity}</li>`)
    .join('');
  const table =
    audit.findings.length === 0
      ? ''
      : `<table><thead><tr><th>severity</th><th>package</th><th>advisory</th><th>CVE</th><th>used by</th></tr></thead><tbody>${audit.findings.map(findingRow).join('')}</tbody></table>`;
  return `${status}<ul class="counts">${counts}</ul>${table}`;
};

const recentRow = (row: AiUsageRow): string => `
  <tr class="${row.outcome === 'ok' ? '' : 'high'}">
    <td>${escapeHtml(row.created_at.slice(0, 16).replace('T', ' '))}</td>
    <td><code>${escapeHtml(row.model)}</code></td>
    <td><span class="badge">${escapeHtml(row.outcome)}</span></td>
    <td>${formatTokens(row.cached_input_tokens)} / ${formatTokens(row.uncached_input_tokens)} / ${formatTokens(row.output_tokens)}</td>
    <td>${row.cost_usd === null ? 'n/a' : formatUsd(Number(row.cost_usd))}${row.peak ? ' <span class="muted">peak</span>' : ''}</td>
    <td>${String(Math.round(row.duration_ms / 100) / 10)}s</td>
  </tr>`;

export const aiSection = (source: AiUsageSource): string => {
  if (source.status === 'unavailable') {
    return `<p class="muted">No usage data: ${escapeHtml(source.reason)}</p>`;
  }
  const summary = summarizeAiUsage(source.rows);
  const { totals } = summary;
  if (totals.calls === 0) {
    return '<p class="muted">Oiva has not read any document yet.</p>';
  }
  const average = totals.costUsd / totals.calls;
  const maxDay = Math.max(...summary.days.map((day) => day.costUsd), Number.MIN_VALUE);
  const bars = summary.days
    .map(
      (day) =>
        `<div class="bar" title="${escapeHtml(day.day)}: ${String(day.calls)} calls, ${formatUsd(day.costUsd)}" style="--h:${String(Math.max((day.costUsd / maxDay) * 100, 4))}"><i></i><span>${escapeHtml(day.day.slice(5))}</span></div>`,
    )
    .join('');
  const models = summary.models
    .map(
      (model) =>
        `<tr><td><code>${escapeHtml(model.provider)}/${escapeHtml(model.model)}</code></td><td>${String(model.calls)}</td><td>${formatTokens(model.cachedInput + model.uncachedInput)}</td><td>${formatTokens(model.output)}</td><td>${String(Math.round(cacheRate(model)))}%</td><td>${formatUsd(model.costUsd)}</td></tr>`,
    )
    .join('');
  return `
  <ul class="counts">
    <li><strong>${formatUsd(totals.costUsd)}</strong>total spent</li>
    <li><strong>${String(totals.calls)}</strong>readings</li>
    <li><strong>${formatUsd(average)}</strong>per reading</li>
    <li><strong>${String(Math.round(cacheRate(totals)))}%</strong>input from cache</li>
    <li><strong>${formatTokens(totals.cachedInput + totals.uncachedInput)} / ${formatTokens(totals.output)}</strong>tokens in / out</li>
    <li><strong>${String(totals.failed)}</strong>failed or declined</li>
    <li><strong>${String(totals.peakCalls)}</strong>at peak price</li>
  </ul>
  ${totals.unpriced > 0 ? `<p class="status ko">${String(totals.unpriced)} readings with an unknown price</p>` : ''}
  <div class="bars">${bars}</div>
  <table><thead><tr><th>model</th><th>calls</th><th>input</th><th>output</th><th>cache</th><th>cost</th></tr></thead><tbody>${models}</tbody></table>
  <h3 class="sub">Latest readings</h3>
  <table><thead><tr><th>when (UTC)</th><th>model</th><th>outcome</th><th>tokens cached / new / out</th><th>cost</th><th>time</th></tr></thead><tbody>${summary.recent.map(recentRow).join('')}</tbody></table>`;
};

const styles = `
  :root { color-scheme: light dark; --bg:#f7f7f5; --card:#fff; --ink:#1d1d1b; --muted:#77776f; --line:#e6e5df; --accent:#2f6fed; --ok:#1f8a5b; --ko:#c2412d; }
  @media (prefers-color-scheme: dark) { :root { --bg:#141413; --card:#1e1e1c; --ink:#f1f0ea; --muted:#9a998f; --line:#2d2d2a; } }
  * { box-sizing: border-box; }
  body { margin:0; font:15px/1.5 system-ui, sans-serif; background:var(--bg); color:var(--ink); }
  main { max-width:1040px; margin:0 auto; padding:48px 24px 80px; }
  h1 { font-size:28px; margin:0; letter-spacing:-0.02em; }
  h2 { font-size:17px; margin:40px 0 16px; }
  h3 { font-size:15px; margin:0; }
  .muted { color:var(--muted); font-size:13px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(300px, 1fr)); gap:16px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:20px; display:flex; flex-direction:column; gap:12px; animation:rise .45s ease both; animation-delay:var(--delay); }
  .card header { display:flex; flex-direction:column; gap:2px; }
  .meter { display:grid; grid-template-columns:1fr auto; font-size:13px; gap:4px; }
  .meter i { grid-column:1/-1; height:6px; border-radius:6px; background:var(--line); overflow:hidden; position:relative; }
  .meter i::after { content:""; position:absolute; inset:0; width:calc(var(--value) * 1%); background:var(--accent); border-radius:6px; transform-origin:left; animation:fill .9s cubic-bezier(.2,.8,.2,1) both; animation-delay:calc(var(--delay, 0ms) + 200ms); }
  .deps { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin:0; font-size:13px; }
  .deps > span:first-child { width:100%; color:var(--muted); }
  code { font:12px ui-monospace, monospace; background:var(--bg); border:1px solid var(--line); padding:2px 6px; border-radius:6px; }
  a { color:var(--accent); text-decoration:none; font-size:13px; }
  .status { font-weight:600; padding:12px 16px; border-radius:10px; margin:0 0 12px; animation:rise .45s ease both; }
  .ok { background:color-mix(in srgb, var(--ok) 14%, transparent); color:var(--ok); }
  .ko { background:color-mix(in srgb, var(--ko) 14%, transparent); color:var(--ko); }
  .counts { list-style:none; display:flex; gap:24px; padding:0; margin:0 0 16px; color:var(--muted); font-size:13px; }
  .counts strong { display:block; font-size:22px; color:var(--ink); }
  table { width:100%; border-collapse:collapse; font-size:13px; background:var(--card); border-radius:12px; overflow:hidden; }
  th, td { text-align:left; padding:10px 12px; border-bottom:1px solid var(--line); }
  .badge { font-weight:600; text-transform:uppercase; font-size:11px; }
  .high .badge, .critical .badge { color:var(--ko); }
  .bars { display:flex; align-items:flex-end; gap:6px; height:120px; margin:0 0 16px; padding:12px; background:var(--card); border:1px solid var(--line); border-radius:12px; }
  .bar { flex:1; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; height:100%; gap:4px; font-size:10px; color:var(--muted); }
  .bar i { width:100%; max-width:28px; height:calc(var(--h) * 1%); background:var(--accent); border-radius:4px 4px 0 0; transform-origin:bottom; animation:grow .7s cubic-bezier(.2,.8,.2,1) both; }
  .sub { margin:20px 0 8px; }
  @keyframes grow { from { transform:scaleY(0); } to { transform:scaleY(1); } }
  .summary { display:flex; gap:32px; margin-top:16px; color:var(--muted); font-size:13px; }
  .summary strong { display:block; color:var(--ink); font-size:22px; }
  @keyframes rise { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }
  @keyframes fill { from { transform:scaleX(0); } to { transform:scaleX(1); } }
  @media (prefers-reduced-motion: reduce) { *, *::after { animation:none !important; } }
`;

export const renderReport = (report: QualityReport): string => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kotelo · quality report</title>
<style>${styles}</style>
</head>
<body>
<main>
  <h1>Kotelo · quality report</h1>
  <p class="muted">Generated ${escapeHtml(report.generatedAt)}</p>
  <div class="summary">
    <div><strong>${String(report.packages.length)}</strong>workspace packages</div>
    <div><strong>${String(report.installedPackages)}</strong>installed packages</div>
  </div>
  <h2>Vulnerability assessment</h2>
  ${auditSection(report.audit)}
  <h2>AI usage · Oiva</h2>
  ${aiSection(report.ai)}
  <h2>Packages</h2>
  <section class="grid">${report.packages.map(packageCard).join('')}</section>
</main>
</body>
</html>
`;
