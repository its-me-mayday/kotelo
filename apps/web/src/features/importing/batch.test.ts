import { describe, expect, it } from 'vitest';
import type { Contract } from '@kotelo/home';
import type { PlanContext } from '../house/proposal-plan';
import type { ContractProposal, Proposal } from '../reading/proposal';
import {
  countBatch,
  importable,
  newItem,
  toFormFields,
  withCategory,
  withProposal,
  withSensitive,
  withSubject,
  withVisibility,
} from './batch';

const pdf = { name: 'bolletta_luce-nov.pdf', size: 1000, type: 'application/pdf' };

const gas: Contract = {
  id: 'c-gas',
  documentId: 'd1',
  documentTitle: 'Contratto gas',
  homeId: 'h1',
  memberId: null,
  kind: 'gas',
  provider: 'Energia Verde',
  reference: null,
  startsOn: null,
  endsOn: null,
  autoRenew: true,
  noticeDays: null,
  installmentCents: null,
  frequency: null,
  installments: null,
  nextDueOn: null,
  paymentMethod: null,
  highlights: [],
  terminatedOn: null,
  terminationDocumentId: null,
};

const context: PlanContext = {
  homes: [
    { id: 'h1', name: 'Via dei Mille', address: 'Via dei Mille 12, Milano', isPrimary: true },
  ],
  contracts: [gas],
  today: '2026-12-11',
  viewerId: 'm1',
  kindLabel: (kind) => kind,
};

const water: ContractProposal = {
  kind: 'water',
  provider: 'Acqua Spa',
  reference: null,
  address: 'Via dei Mille 12, Milano',
  startsOn: null,
  endsOn: null,
  autoRenew: true,
  noticeDays: null,
  installment: { amountCents: 5400, frequency: 'quarterly', count: null, nextDueOn: '2027-01-15' },
  paymentMethod: 'direct_debit',
  terminatesOn: null,
  highlights: [],
};

const proposal: Proposal = {
  title: 'Bolletta luce novembre',
  category: 'bill',
  subjectId: null,
  sensitive: false,
  visibility: 'family',
  issuedOn: '2026-11-05',
  expiresOn: null,
  payment: { title: 'Pagare la luce', amountCents: 8735, dueOn: '2026-12-20', directDebit: false },
  contract: null,
  work: null,
  summary: 'Bolletta di novembre.',
  confidence: 'high',
};

describe('newItem', () => {
  it('starts from the file name', () => {
    const item = newItem('k1', pdf, 'drive');
    expect(item).toMatchObject({ status: 'waiting', problem: null, source: 'drive' });
    expect(item.fields.title).toBe('Bolletta luce nov');
  });

  it('marks files kotelo cannot keep', () => {
    expect(
      newItem('k2', { name: 'film.mp4', size: 10, type: 'video/mp4' }, 'computer'),
    ).toMatchObject({
      status: 'failed',
      problem: 'unsupported',
    });
  });
});

describe('withProposal', () => {
  it('fills every field and the deadline', () => {
    const item = withProposal(newItem('k1', pdf, 'computer'), proposal, context);
    expect(item.status).toBe('ready');
    expect(item.summary).toBe('Bolletta di novembre.');
    expect(item.fields).toMatchObject({
      title: 'Bolletta luce novembre',
      category: 'bill',
      issuedOn: '2026-11-05',
      expiresOn: '',
      withDeadline: true,
      deadlineAmount: '87.35',
    });
  });

  it('leaves the deadline off without a payment', () => {
    const item = withProposal(
      newItem('k1', pdf, 'computer'),
      {
        ...proposal,
        subjectId: 'm-edo',
        expiresOn: '2030-01-01',
        payment: null,
      },
      context,
    );
    expect(item.fields).toMatchObject({
      subjectId: 'm-edo',
      withDeadline: false,
      deadlineTitle: '',
    });
  });
});

describe('contracts in a batch', () => {
  const read = (overrides: Partial<Proposal>) =>
    withProposal(newItem('k1', pdf, 'computer'), { ...proposal, ...overrides }, context).fields;

  it('carries the contract and its recurring auto-paying deadline', () => {
    const fields = read({ category: 'contract', payment: null, contract: water });
    expect(fields).toMatchObject({
      withContract: true,
      withDeadline: true,
      deadlineRecurrence: 'quarterly',
      deadlineAutoPay: true,
      deadlineDueOn: '2027-01-15',
    });
    const entries = Object.fromEntries(toFormFields(fields));
    expect(entries).toMatchObject({
      withContract: 'on',
      contractKind: 'water',
      contractProvider: 'Acqua Spa',
      contractOwner: 'home:h1',
      contractPaymentMethod: 'direct_debit',
      deadlineRecurrence: 'quarterly',
      deadlineAutoPay: 'on',
    });
  });

  it('leaves the contract out when it can be switched off', () => {
    const fields = { ...read({ payment: null, contract: water }), withContract: false };
    expect(Object.fromEntries(toFormFields(fields))).not.toHaveProperty('withContract');
  });

  it('keeps the document but no contract when the provider is unknown', () => {
    const fields = read({ payment: null, contract: { ...water, provider: '' } });
    expect(fields).toMatchObject({ contract: null, withContract: false });
  });

  it('closes the matching contract for a cancellation letter', () => {
    const fields = read({
      payment: null,
      contract: { ...water, kind: 'gas', provider: 'Energia Verde', terminatesOn: '2027-01-31' },
    });
    expect(fields).toMatchObject({
      contract: null,
      withContract: true,
      terminateContract: 'c-gas',
      terminateOn: '2027-01-31',
    });
    expect(Object.fromEntries(toFormFields(fields))).toMatchObject({
      terminateContract: 'c-gas',
      terminateOn: '2027-01-31',
    });
  });

  it('keeps a cancellation letter as a plain document when no contract matches', () => {
    const fields = read({
      payment: null,
      contract: { ...water, kind: 'mobile', terminatesOn: '2027-01-31' },
    });
    expect(fields).toMatchObject({ terminateContract: '', withContract: false });
  });

  it('can switch a cancellation off', () => {
    const fields = {
      ...read({ payment: null, contract: { ...water, kind: 'gas', terminatesOn: '2027-01-31' } }),
      withContract: false,
    };
    expect(Object.fromEntries(toFormFields(fields))).not.toHaveProperty('terminateContract');
  });
});

describe('privacy rules', () => {
  const fields = newItem('k1', pdf, 'computer').fields;

  it('makes health documents private until someone is chosen', () => {
    const health = withCategory(fields, 'health');
    expect(health).toMatchObject({ sensitive: true, visibility: 'private' });
    expect(withSubject(health, 'm-edo').visibility).toBe('personal');
    expect(withSubject(withSubject(health, 'm-edo'), '').visibility).toBe('private');
    expect(withCategory({ ...fields, subjectId: 'm-edo' }, 'health').visibility).toBe('personal');
  });

  it('keeps ordinary documents for the family', () => {
    expect(withCategory(fields, 'bill')).toMatchObject({ sensitive: false, visibility: 'family' });
    expect(withSubject(fields, 'm-edo')).toMatchObject({
      subjectId: 'm-edo',
      visibility: 'family',
    });
  });

  it('never shares sensitive documents with the whole family', () => {
    const sensitive = withSensitive(fields, true);
    expect(sensitive.visibility).toBe('private');
    expect(withSensitive({ ...fields, subjectId: 'm-edo' }, true).visibility).toBe('personal');
    expect(withVisibility(sensitive, 'family').sensitive).toBe(false);
    expect(withVisibility(sensitive, 'personal')).toMatchObject({ sensitive: true });
    expect(withSensitive(sensitive, false)).toMatchObject({
      sensitive: false,
      visibility: 'private',
    });
  });
});

describe('importing', () => {
  it('needs a title and a category', () => {
    const item = newItem('k1', pdf, 'computer');
    expect(importable(item)).toBe(false);
    expect(importable({ ...item, fields: withCategory(item.fields, 'bill') })).toBe(true);
    expect(
      importable({ ...item, fields: { ...withCategory(item.fields, 'bill'), title: ' ' } }),
    ).toBe(false);
    expect(importable({ ...withProposal(item, proposal, context), status: 'saved' })).toBe(false);
  });

  it('writes the fields the upload form uses', () => {
    const fields = withProposal(newItem('k1', pdf, 'computer'), proposal, context).fields;
    expect(Object.fromEntries(toFormFields(fields))).toEqual({
      title: 'Bolletta luce novembre',
      category: 'bill',
      subjectId: '',
      visibility: 'family',
      issuedOn: '2026-11-05',
      expiresOn: '',
      withDeadline: 'on',
      deadlineTitle: 'Pagare la luce',
      deadlineDueOn: '2026-12-20',
      deadlineAmount: '87.35',
      deadlineRecurrence: 'none',
    });
    const secret = Object.fromEntries(
      toFormFields({ ...withSensitive(fields, true), withDeadline: false }),
    );
    expect(secret).toMatchObject({ sensitive: 'on', visibility: 'private' });
    expect(secret).not.toHaveProperty('withDeadline');
    expect(Object.fromEntries(toFormFields({ ...fields, visibility: 'shared' })).visibility).toBe(
      'private',
    );
  });

  it('counts the batch', () => {
    const ready = withProposal(newItem('a', pdf, 'computer'), proposal, context);
    expect(
      countBatch([
        ready,
        { ...ready, key: 'b', status: 'reading' },
        { ...ready, key: 'c', status: 'saved' },
      ]),
    ).toEqual({ total: 3, reading: 1, importable: 1, saved: 1 });
  });
});
