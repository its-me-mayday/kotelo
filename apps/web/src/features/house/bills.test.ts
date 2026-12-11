import { describe, expect, it } from 'vitest';
import { billsOf, billsTotal, toBills } from './bills';

const document = (id: string, contract: string | null, issued: string | null, created: string) => ({
  id,
  contract_id: contract,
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
      { id: 'b', contractId: 'c1', title: 'Bolletta b', date: '2026-10-05', amountCents: null },
      { id: 'a', contractId: 'c1', title: 'Bolletta a', date: '2026-08-10', amountCents: 8735 },
    ]);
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
