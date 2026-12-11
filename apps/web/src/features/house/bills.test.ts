import { describe, expect, it } from 'vitest';
import type { Contract } from '@kotelo/home';
import { billsOf, billsTotal, inGroup, proposeLinks, toBills, toUnlinkedBills } from './bills';

const document = (
  id: string,
  contract: string | null,
  issued: string | null,
  created: string,
  category = 'bill.electricity',
) => ({
  id,
  contract_id: contract,
  category,
  title: `Bolletta ${id}`,
  issued_on: issued,
  created_at: `${created}T10:00:00Z`,
});

describe('toBills', () => {
  it('lists the bills of a contract newest first with their amount', () => {
    const bills = toBills(
      [
        document('a', 'c1', '2026-08-10', '2026-09-01'),
        document('b', 'c1', null, '2026-10-05'),
        document('c', null, null, '2026-10-06'),
      ],
      [
        { document_id: 'a', amount_cents: 8735 },
        { document_id: 'x', amount_cents: 1 },
        { document_id: null, amount_cents: 2 },
      ],
    );
    expect(bills).toEqual([
      {
        id: 'b',
        contractId: 'c1',
        group: 'bill',
        title: 'Bolletta b',
        date: '2026-10-05',
        amountCents: null,
      },
      {
        id: 'a',
        contractId: 'c1',
        group: 'bill',
        title: 'Bolletta a',
        date: '2026-08-10',
        amountCents: 8735,
      },
    ]);
  });
});

describe('inGroup', () => {
  it('tells contractual documents from bills', () => {
    const all = toBills(
      [
        document('a', 'c1', '2026-08-10', '2026-08-10'),
        document('b', 'c1', '2026-09-10', '2026-09-10', 'contract.addendum'),
      ],
      [],
    );
    expect(inGroup('contract', all).map((item) => item.id)).toEqual(['b']);
    expect(inGroup('bill', all).map((item) => item.id)).toEqual(['a']);
  });
});

describe('billsOf and billsTotal', () => {
  const bills = toBills(
    [
      document('a', 'c1', '2026-08-10', '2026-08-10'),
      document('b', 'c2', '2026-09-10', '2026-09-10'),
    ],
    [
      { document_id: 'a', amount_cents: 100 },
      { document_id: 'b', amount_cents: 250 },
    ],
  );

  it('keeps those of one contract and adds up the amounts that are known', () => {
    expect(billsOf('c1', bills).map((bill) => bill.id)).toEqual(['a']);
    expect(billsTotal(bills)).toBe(350);
    expect(billsTotal([])).toBe(0);
  });
});

describe('toUnlinkedBills and proposeLinks', () => {
  const contract = (id: string, provider: string, terminatedOn: string | null = null) =>
    ({
      id,
      provider,
      kind: 'electricity',
      terminatedOn,
      endsOn: null,
      autoRenew: true,
    }) as Contract;

  const unlinked = toUnlinkedBills(
    [
      document('a', null, '2026-08-10', '2026-08-11'),
      { ...document('b', null, null, '2026-10-05'), title: 'Fattura ottobre' },
      { ...document('c', null, null, '2026-09-05'), title: 'Ricevuta' },
    ],
    [
      { document_id: 'b', amount_cents: 100, title: 'Energia Verde ottobre' },
      { document_id: 'a', amount_cents: 1 },
    ],
  );

  it('lists the loose bills newest first with what can tell their provider', () => {
    expect(unlinked.map((bill) => bill.id)).toEqual(['b', 'c', 'a']);
    expect(unlinked[0]?.clue).toBe('Fattura ottobre Energia Verde ottobre');
  });

  it('never proposes a contract file, nor its own termination letter, as a document of itself', () => {
    const luce = {
      ...contract('luce', 'Energia Verde'),
      documentId: 'a',
      terminationDocumentId: 'b',
    } as Contract;
    expect(proposeLinks([luce], unlinked)).toEqual([]);
  });

  it('proposes the contract whose provider the bill names, even an ended one', () => {
    const contracts = [
      contract('luce', 'Energia Verde', '2026-01-01'),
      contract('gas', 'Gas Sole'),
    ];
    expect(
      proposeLinks(contracts, unlinked).map((item) => [item.bill.id, item.contractId]),
    ).toEqual([['b', 'luce']]);
    expect(proposeLinks([], unlinked)).toEqual([]);
  });
});
