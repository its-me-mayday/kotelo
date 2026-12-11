export const factStatuses = ['documented', 'declared', 'inferred', 'unverified'] as const;

export type FactStatus = (typeof factStatuses)[number];

export interface FactDraft {
  readonly subjectId: string | null;
  readonly documentId: string | null;
  readonly module: string;
  readonly kind: string;
  readonly text: string | null;
  readonly number: number | null;
  readonly unit: string | null;
  readonly validFrom: string | null;
  readonly validTo: string | null;
  readonly status: FactStatus;
}

export const fact = (
  source: Pick<FactDraft, 'module' | 'documentId' | 'subjectId' | 'status'>,
  kind: string,
  value: { readonly text?: string; readonly number?: number; readonly unit?: string },
  validity: { readonly from?: string | null; readonly to?: string | null } = {},
): FactDraft => ({
  ...source,
  kind,
  text: value.text ?? null,
  number: value.number ?? null,
  unit: value.unit ?? null,
  validFrom: validity.from ?? null,
  validTo: validity.to ?? null,
});
