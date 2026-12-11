export const severities = ['info', 'low', 'moderate', 'high', 'critical'] as const;

export type Severity = (typeof severities)[number];

export interface AuditException {
  readonly id: number;
  readonly reason: string;
  readonly expires: string;
}

export interface AuditFinding {
  readonly id: number;
  readonly module: string;
  readonly severity: Severity;
  readonly title: string;
  readonly url: string;
  readonly cves: readonly string[];
  readonly importers: readonly string[];
  readonly excepted: boolean;
}

export interface AuditEvaluation {
  readonly findings: readonly AuditFinding[];
  readonly blocking: readonly AuditFinding[];
  readonly counts: Readonly<Record<Severity, number>>;
}

interface RawAdvisory {
  readonly id: number;
  readonly module_name: string;
  readonly severity: Severity;
  readonly title: string;
  readonly url: string;
  readonly cves?: readonly string[];
  readonly findings?: readonly { readonly version?: string; readonly paths?: readonly string[] }[];
}

export interface RawAuditReport {
  readonly advisories?: Readonly<Record<string, RawAdvisory>>;
}

const maxAllowedSeverity: Severity = 'moderate';

const rank = (severity: Severity): number => severities.indexOf(severity);

const importerOf = (path: string): string => (path.split('>')[0] ?? '.').replaceAll('__', '/');

const isExcepted = (id: number, exceptions: readonly AuditException[], today: Date): boolean =>
  exceptions.some((exception) => exception.id === id && new Date(exception.expires) >= today);

export const evaluateAudit = (
  report: RawAuditReport,
  exceptions: readonly AuditException[],
  today: Date,
): AuditEvaluation => {
  const findings = Object.values(report.advisories ?? {}).map((advisory): AuditFinding => ({
    id: advisory.id,
    module: advisory.module_name,
    severity: advisory.severity,
    title: advisory.title,
    url: advisory.url,
    cves: advisory.cves ?? [],
    importers: [
      ...new Set(
        (advisory.findings ?? []).flatMap((finding) => (finding.paths ?? []).map(importerOf)),
      ),
    ],
    excepted: isExcepted(advisory.id, exceptions, today),
  }));
  const counts = Object.fromEntries(
    severities.map((severity) => [
      severity,
      findings.filter((finding) => finding.severity === severity).length,
    ]),
  ) as Record<Severity, number>;
  return {
    findings,
    blocking: findings.filter(
      (finding) => rank(finding.severity) > rank(maxAllowedSeverity) && !finding.excepted,
    ),
    counts,
  };
};
