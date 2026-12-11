import { runAudit } from './run-audit.ts';

const { findings, blocking, counts } = runAudit();

findings.forEach((finding) => {
  const marker = finding.excepted ? ' (excepted)' : '';
  process.stdout.write(
    `${finding.severity}${marker} ${finding.module}: ${finding.title} [${finding.cves.join(', ')}] used by ${finding.importers.join(', ')}\n`,
  );
});

const summary = Object.entries(counts)
  .map(([severity, count]) => `${severity} ${String(count)}`)
  .join(', ');
process.stdout.write(`audit: ${summary}\n`);

if (blocking.length > 0) {
  process.stderr.write(`${String(blocking.length)} finding(s) above medium severity\n`);
  process.exit(1);
}
