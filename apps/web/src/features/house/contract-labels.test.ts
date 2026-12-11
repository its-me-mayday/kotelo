import { describe, expect, it } from 'vitest';
import { translator } from '../../i18n/i18n';
import { contractEditorLabels, contractKindLabels } from './contract-labels';

describe('contract labels', () => {
  it('names every kind and frequency in both languages', () => {
    const italian = contractEditorLabels(translator('it'));
    expect(italian.kinds.mobile).toBe('Telefono');
    expect(italian.frequencies.bimonthly).toBe('ogni 2 mesi');
    expect(italian.owner).toBe('Di chi è');
    expect(italian.paymentMethods.direct_debit).toBe('Addebito diretto (RID)');
    expect(Object.values(contractKindLabels(translator('en')))).not.toContain('');
  });
});
