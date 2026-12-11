import { suggestContract, type Contract } from '@kotelo/home';
import { categoryGroup } from '../today/labels';

export type LinkedGroup = 'bill' | 'contract';

export const linkableGroups: readonly string[] = ['bill', 'contract'];

export interface Bill {
  readonly id: string;
  readonly contractId: string;
  readonly group: LinkedGroup;
  readonly title: string;
  readonly date: string;
  readonly amountCents: number | null;
}

export interface BillDocumentRow {
  readonly id: string;
  readonly contract_id: string | null;
  readonly category: string;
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
              group: categoryGroup(document.category) === 'contract' ? 'contract' : 'bill',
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

export const inGroup = (group: LinkedGroup, bills: readonly Bill[]): Bill[] =>
  bills.filter((bill) => bill.group === group);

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
    const isContractFile = contracts.some(
      (item) => item.documentId === bill.id || item.terminationDocumentId === bill.id,
    );
    const contract = isContractFile ? null : suggestContract(contracts, bill.clue, anyTime);
    return contract === null ? [] : [{ bill, contractId: contract.id }];
  });
