import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentDetail, Membership } from '../../../features/documents/detail';

type Outcome = { ok: true; id: string } | { ok: false; reason: 'database' | 'storage' };

const state = vi.hoisted(() => {
  const initial = (): Outcome => ({ ok: true, id: 'new-doc' });
  return {
    membership: null as Membership | null,
    document: null as DocumentDetail | null,
    created: [] as unknown[],
    deleted: [] as string[],
    deletedFiles: [] as unknown[],
    outcome: initial(),
    deadlineOutcome: initial(),
    deadlines: [] as unknown[],
    contracts: [] as unknown[],
    contractOutcome: initial(),
    facts: [] as unknown[],
    factOutcome: initial(),
    terminations: [] as unknown[],
    readings: [] as unknown[],
    usage: null as Record<string, unknown> | null,
    recorded: [] as unknown[],
    recordFails: false,
    redirects: [] as string[],
  };
});

vi.mock('../../../adapters/deepseek/document-reader', () => ({
  readDocument: (input: unknown) => {
    state.readings.push(input);
    return Promise.resolve({
      outcome: { ok: false, reason: 'failed' },
      usage: state.usage,
    });
  },
}));

vi.mock('../../../i18n/server', () => ({
  requestLocale: () => Promise.resolve('it'),
  appTimeZone: () => 'Europe/Rome',
}));

vi.mock('../../../adapters/supabase/readers', () => ({
  loadViewer: () =>
    Promise.resolve({ userId: 'u1', displayName: 'Luca', membership: state.membership }),
  loadMembers: () =>
    Promise.resolve([
      { id: 'm-luca', displayName: 'Luca', hasAccount: true },
      { id: 'm-edoardo', displayName: 'Edoardo', hasAccount: false },
    ]),
  loadDocument: () => Promise.resolve(state.document),
  loadHomes: () =>
    Promise.resolve([{ id: 'h-main', name: 'Casa', address: null, isPrimary: true }]),
  loadContracts: () => Promise.resolve([{ id: 'c-gas' }]),
}));

vi.mock('../../../adapters/supabase/writers', () => ({
  createDocument: (_membership: Membership, draft: unknown) => {
    state.created.push(draft);
    return Promise.resolve(state.outcome);
  },
  deleteDocument: (id: string, file: unknown) => {
    state.deleted.push(id);
    state.deletedFiles.push(file);
    return Promise.resolve(state.outcome);
  },
  recordUsage: (_membership: Membership, usage: unknown) => {
    state.recorded.push(usage);
    return state.recordFails ? Promise.reject(new Error('down')) : Promise.resolve(true);
  },
  createContract: (_membership: Membership, documentId: string, contract: unknown) => {
    state.contracts.push({ documentId, contract });
    return Promise.resolve(state.contractOutcome);
  },
  recordFact: (_membership: Membership, fact: unknown) => {
    state.facts.push(fact);
    return Promise.resolve(state.factOutcome);
  },
  terminateContract: (documentId: string, termination: unknown) => {
    state.terminations.push({ documentId, termination });
    return Promise.resolve({ ok: true, id: 'c-gas' });
  },
  createDeadline: (_membership: Membership, documentId: string, deadline: unknown) => {
    state.deadlines.push({ documentId, deadline });
    return Promise.resolve(state.deadlineOutcome);
  },
}));

vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    state.redirects.push(path);
  },
}));

const { readWithOiva, removeDocument, saveDocument, uploadDocument } = await import('./actions');

const owner: Membership = { memberId: 'm-luca', familyId: 'fam', role: 'owner' };

const uploadForm = (fields: Record<string, string> = {}, withFile = true): FormData => {
  const form = new FormData();
  const values = { title: 'Pagella', category: 'note', visibility: 'family', ...fields };
  Object.entries(values).forEach(([name, value]) => {
    form.set(name, value);
  });
  if (withFile) {
    form.set('file', new File(['%PDF'], 'pagella.pdf', { type: 'application/pdf' }));
  }
  return form;
};

const empty = { errors: {}, failure: null };

describe('uploadDocument', () => {
  beforeEach(() => {
    state.membership = owner;
    state.created.length = 0;
    state.deleted.length = 0;
    state.deletedFiles.length = 0;
    state.deadlines.length = 0;
    state.redirects.length = 0;
    state.outcome = { ok: true, id: 'new-doc' };
    state.deadlineOutcome = { ok: true, id: 'deadline-1' };
    state.contracts.length = 0;
    state.contractOutcome = { ok: true, id: 'contract-1' };
  });

  const contractFields = {
    withContract: 'on',
    contractKind: 'internet',
    contractProvider: 'FibraCasa',
    contractAmount: '29,90',
    contractFrequency: 'monthly',
    contractOwner: 'home:h-main',
  };

  it('files the contract read from the document', async () => {
    expect(await saveDocument(uploadForm(contractFields))).toEqual({ ok: true, id: 'new-doc' });
    expect(state.contracts).toMatchObject([
      { documentId: 'new-doc', contract: { provider: 'FibraCasa', homeId: 'h-main' } },
    ]);
  });

  const workFields = {
    withWork: 'on',
    workKind: 'payslip',
    workEmployer: 'Acme',
    workPeriod: '2026-11',
    workGross: '2450',
    workNet: '1850',
  };

  it('records the work facts of a payslip the family member confirmed', async () => {
    state.facts.length = 0;
    expect(await saveDocument(uploadForm(workFields))).toEqual({ ok: true, id: 'new-doc' });
    expect(state.facts).toContainEqual(
      expect.objectContaining({
        module: 'work',
        kind: 'payslip.net_monthly',
        number: 1850,
        documentId: 'new-doc',
        status: 'documented',
      }),
    );
  });

  it('refuses a work section that cannot be right and saves nothing', async () => {
    state.created.length = 0;
    expect(await saveDocument(uploadForm({ ...workFields, workNet: '9999' }))).toEqual({
      ok: false,
      state: { errors: { work: 'invalid' }, failure: null },
    });
    expect(state.created).toEqual([]);
  });

  it('removes the document again when its work facts cannot be recorded', async () => {
    state.factOutcome = { ok: false, reason: 'database' };
    state.deleted.length = 0;
    expect(await saveDocument(uploadForm(workFields))).toMatchObject({ ok: false });
    expect(state.deleted).toEqual(['new-doc']);
    state.factOutcome = { ok: true, id: 'new-doc' };
  });

  it('publishes what the contract says as facts of the document', async () => {
    state.facts.length = 0;
    await saveDocument(uploadForm(contractFields));
    expect(state.facts).toContainEqual(
      expect.objectContaining({
        module: 'home',
        kind: 'contract.provider',
        text: 'FibraCasa',
        documentId: 'new-doc',
        status: 'documented',
      }),
    );
  });

  it('removes the document again when its facts cannot be recorded', async () => {
    state.factOutcome = { ok: false, reason: 'database' };
    state.deleted.length = 0;
    expect(await saveDocument(uploadForm(contractFields))).toMatchObject({ ok: false });
    expect(state.deleted).toEqual(['new-doc']);
    state.factOutcome = { ok: true, id: 'new-doc' };
  });

  it('closes the contract a termination letter refers to', async () => {
    state.terminations.length = 0;
    expect(
      await saveDocument(uploadForm({ terminateContract: 'c-gas', terminateOn: '2027-01-31' })),
    ).toEqual({ ok: true, id: 'new-doc' });
    expect(state.terminations).toEqual([
      { documentId: 'new-doc', termination: { contractId: 'c-gas', on: '2027-01-31' } },
    ]);
    expect(
      await saveDocument(uploadForm({ terminateContract: 'c-unknown', terminateOn: '2027-01-31' })),
    ).toEqual({ ok: false, state: { errors: { contract: 'invalid' }, failure: null } });
  });

  it('rejects a contract placed in an unknown home', async () => {
    const result = await saveDocument(uploadForm({ ...contractFields, contractOwner: 'home:x' }));

    expect(result).toEqual({
      ok: false,
      state: { errors: { contract: 'invalid' }, failure: null },
    });
    expect(state.created).toEqual([]);
  });

  it('removes the document again when its contract cannot be filed', async () => {
    state.contractOutcome = { ok: false, reason: 'database' };

    const result = await saveDocument(uploadForm(contractFields));

    expect(result).toEqual({ ok: false, state: { errors: {}, failure: 'database' } });
    expect(state.deleted).toEqual(['new-doc']);
    expect(state.deletedFiles).toEqual([
      { path: 'fam/new-doc/pagella.pdf', name: 'pagella.pdf', size: 4, type: 'application/pdf' },
    ]);
  });

  it('adds the deadline proposed with the document', async () => {
    const result = await saveDocument(
      uploadForm({
        withDeadline: 'on',
        deadlineTitle: 'Pagare la bolletta',
        deadlineDueOn: '2026-12-20',
        deadlineAmount: '87,35',
      }),
    );

    expect(result).toEqual({ ok: true, id: 'new-doc' });
    expect(state.deadlines).toEqual([
      {
        documentId: 'new-doc',
        deadline: {
          title: 'Pagare la bolletta',
          dueOn: '2026-12-20',
          amountCents: 8735,
          recurrence: 'none',
          autoPay: false,
        },
      },
    ]);
  });

  it('rejects an incomplete deadline before saving anything', async () => {
    const result = await saveDocument(uploadForm({ withDeadline: 'on', deadlineTitle: '' }));

    expect(result).toEqual({
      ok: false,
      state: { errors: { deadline: 'invalid' }, failure: null },
    });
    expect(state.created).toEqual([]);
  });

  it('removes the document again when its deadline cannot be added', async () => {
    state.deadlineOutcome = { ok: false, reason: 'database' };

    const result = await saveDocument(
      uploadForm({ withDeadline: 'on', deadlineTitle: 'Pagare', deadlineDueOn: '2026-12-20' }),
    );

    expect(result).toEqual({ ok: false, state: { errors: {}, failure: 'database' } });
    expect(state.deleted).toEqual(['new-doc']);
  });

  it('stores a valid document and opens it', async () => {
    await uploadDocument(empty, uploadForm());

    expect(state.created).toHaveLength(1);
    expect(state.redirects).toEqual(['/documents/new-doc']);
  });

  it('links a bill or contract document to a known contract, and nothing else', async () => {
    await uploadDocument(empty, uploadForm({ category: 'bill', contractId: 'c-gas' }));
    await uploadDocument(empty, uploadForm({ category: 'bill', contractId: 'c-unknown' }));
    await uploadDocument(empty, uploadForm({ category: 'note', contractId: 'c-gas' }));
    await uploadDocument(empty, uploadForm({ category: 'contract', contractId: 'c-gas' }));
    expect(
      state.created.map((draft) => (draft as { contractId: string | null }).contractId),
    ).toEqual(['c-gas', null, null, 'c-gas']);
  });

  it('refuses people outside a family and read-only members', async () => {
    state.membership = null;
    expect(await uploadDocument(empty, uploadForm())).toEqual({ errors: {}, failure: 'forbidden' });
    state.membership = { ...owner, role: 'viewer' };
    expect(await uploadDocument(empty, uploadForm())).toEqual({ errors: {}, failure: 'forbidden' });
    expect(state.created).toEqual([]);
  });

  it('returns the problems of an invalid draft', async () => {
    const result = await uploadDocument(empty, uploadForm({ title: '', subjectId: 'm-stranger' }));

    expect(result).toEqual({ errors: { title: 'required', subject: 'invalid' }, failure: null });
    expect(state.created).toEqual([]);
  });

  it('asks for a file when none arrives', async () => {
    const result = await uploadDocument(empty, uploadForm({}, false));

    expect(result.errors.file).toBe('required');
  });

  it('reports a storage failure', async () => {
    state.outcome = { ok: false, reason: 'storage' };

    expect(await uploadDocument(empty, uploadForm())).toEqual({ errors: {}, failure: 'storage' });
    expect(state.redirects).toEqual([]);
  });
});

describe('removeDocument', () => {
  const document: DocumentDetail = {
    id: 'd1',
    title: 'Bolletta',
    category: 'bill',
    visibility: 'family',
    sensitive: false,
    expiresOn: null,
    subjectName: null,
    createdAt: '2026-12-01T10:00:00Z',
    ownerId: 'm-nicole',
    ownerName: 'Nicole',
    subjectId: null,
    issuedOn: null,
    file: null,
    sharedWith: [],
  };

  const removeForm = (id?: string): FormData => {
    const form = new FormData();
    if (id !== undefined) {
      form.set('id', id);
    }
    return form;
  };

  beforeEach(() => {
    state.membership = owner;
    state.document = document;
    state.deleted.length = 0;
    state.redirects.length = 0;
    state.outcome = { ok: true, id: 'd1' };
  });

  it('deletes a document the viewer may edit and returns to the list', async () => {
    await removeDocument({ failure: null }, removeForm('d1'));

    expect(state.deleted).toEqual(['d1']);
    expect(state.redirects).toEqual(['/documents']);
  });

  it('refuses requests without an id or a family', async () => {
    expect(await removeDocument({ failure: null }, removeForm())).toEqual({ failure: 'forbidden' });
    state.membership = null;
    expect(await removeDocument({ failure: null }, removeForm('d1'))).toEqual({
      failure: 'forbidden',
    });
  });

  it('reports documents that are gone or hidden', async () => {
    state.document = null;

    expect(await removeDocument({ failure: null }, removeForm('d1'))).toEqual({
      failure: 'missing',
    });
  });

  it('refuses documents the viewer may only read', async () => {
    state.document = { ...document, visibility: 'personal' };

    expect(await removeDocument({ failure: null }, removeForm('d1'))).toEqual({
      failure: 'forbidden',
    });
    expect(state.deleted).toEqual([]);
  });

  it('reports a failed deletion', async () => {
    state.outcome = { ok: false, reason: 'storage' };

    expect(await removeDocument({ failure: null }, removeForm('d1'))).toEqual({
      failure: 'storage',
    });
  });
});

describe('readWithOiva', () => {
  beforeEach(() => {
    state.membership = owner;
    state.readings.length = 0;
    state.recorded.length = 0;
  });

  it('sends the file with the family and the language to the reader', async () => {
    const form = new FormData();
    form.set('file', new File(['%PDF'], 'scan.pdf', { type: '' }));

    expect(await readWithOiva(form)).toEqual({ ok: false, reason: 'failed' });
    expect(state.recorded).toEqual([]);
    expect(state.readings[0]).toMatchObject({
      type: 'application/pdf',
      locale: 'it',
      members: [{ displayName: 'Luca' }, { displayName: 'Edoardo' }],
    });
  });

  it('refuses requests without a file or a family', async () => {
    expect(await readWithOiva(new FormData())).toEqual({ ok: false, reason: 'forbidden' });
    state.membership = null;
    const form = new FormData();
    form.set('file', new File(['x'], 'a.pdf'));
    expect(await readWithOiva(form)).toEqual({ ok: false, reason: 'forbidden' });
    expect(state.readings).toEqual([]);
  });

  it('records and logs what the reading cost without the document', async () => {
    const usage = { provider: 'deepseek', model: 'deepseek-flash', costUsd: 0.0001 };
    state.usage = usage;
    const log = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const form = new FormData();
    form.set('file', new File(['%PDF'], 'segreto.pdf', { type: 'application/pdf' }));

    await readWithOiva(form);
    state.recordFails = true;
    await readWithOiva(form);

    expect(state.recorded).toEqual([usage, usage]);
    const lines = log.mock.calls.map(
      ([line]) => JSON.parse(String(line)) as Record<string, unknown>,
    );
    expect(lines[0]).toMatchObject({
      event: 'oiva.reading',
      family: 'fam',
      costUsd: 0.0001,
      recorded: true,
    });
    expect(lines[1]).toMatchObject({ recorded: false });
    expect(JSON.stringify(lines)).not.toContain('segreto');
    log.mockRestore();
    state.usage = null;
    state.recordFails = false;
  });

  it('reads blobs without a name', async () => {
    const form = new FormData();
    form.set('file', new Blob(['x'], { type: 'image/png' }));

    await readWithOiva(form);

    expect(state.readings[0]).toMatchObject({ type: 'image/png' });
  });
});
