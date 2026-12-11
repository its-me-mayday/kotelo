import { suggestContract, type Contract } from '@kotelo/home';

export interface Bill {
  readonly id: string;
  readonly contractId: string;
  readonly title: string;
  readonly date: string;
  readonly amountCents: number | null;
}

export interface BillDocumentRow {
  readonly id: string;
  readonly contract_id: string | null;
  readonly title: string;
  readonly issued_on: string | null;
  readonly created_at: string;
}

export interface BillDeadlineRow {
  readonly document_id: string | null;
  readonly amount_cents: number | null;
  readonly title?: string;
}

export const toBills = (
  documents: readonly BillDocumentRow[],
  deadlines: readonly BillDeadlineRow[],
): Bill[] =>
  documents
    .flatMap((document): Bill[] =>
      document.contract_id === null
        ? []
        : [
            {
              id: document.id,
              contractId: document.contract_id,
              title: document.title,
              date: document.issued_on ?? document.created_at.slice(0, 10),
              amountCents:
                deadlines.find((deadline) => deadline.document_id === document.id)?.amount_cents ??
                null,
            },
          ],
    )
    .sort((a, b) => b.date.localeCompare(a.date));

export const billsOf = (contractId: string, bills: readonly Bill[]): Bill[] =>
  bills.filter((bill) => bill.contractId === contractId);

export const billsTotal = (bills: readonly Bill[]): number =>
  bills.reduce((total, bill) => total + (bill.amountCents ?? 0), 0);

export interface UnlinkedBill {
  readonly id: string;
  readonly title: string;
  readonly date: string;
  readonly clue: string;
}

export interface LinkProposal {
  readonly bill: UnlinkedBill;
  readonly contractId: string;
}

export const toUnlinkedBills = (
  documents: readonly BillDocumentRow[],
  deadlines: readonly BillDeadlineRow[],
): UnlinkedBill[] =>
  documents
    .map((document) => ({
      id: document.id,
      title: document.title,
      date: document.issued_on ?? document.created_at.slice(0, 10),
      clue: [
        document.title,
        ...deadlines
          .filter((deadline) => deadline.document_id === document.id)
          .map((deadline) => deadline.title ?? ''),
      ].join(' '),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

const anyTime = '0000-01-01';

export const proposeLinks = (
  contracts: readonly Contract[],
  bills: readonly UnlinkedBill[],
): LinkProposal[] =>
  bills.flatMap((bill): LinkProposal[] => {
    const contract = suggestContract(contracts, bill.clue, anyTime);
    return contract === null ? [] : [{ bill, contractId: contract.id }];
  });
