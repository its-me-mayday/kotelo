import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentDraft } from '../../features/documents/draft';

const state = vi.hoisted(() => ({
  calls: [] as string[],
  failures: new Set<string>(),
  rpcCode: '',
  deletedRows: [{ id: 'd1' }] as { id: string }[],
}));

const rejection = (step: string) =>
  Promise.resolve({
    error: state.failures.has(step)
      ? { message: step, code: state.failures.has('check') ? '23514' : '42501' }
      : null,
  });

const outcome = (step: string) =>
  Promise.resolve({ error: state.failures.has(step) ? { message: step } : null });

vi.mock('./server-client', () => ({
  supabaseServerClient: () =>
    Promise.resolve({
      from: (table: string) => ({
        insert: (rows: unknown) => {
          state.calls.push(`${table}.insert ${JSON.stringify(rows)}`);
          return Object.assign(rejection(`${table}.insert`), {
            select: () => ({
              single: () =>
                Promise.resolve(
                  state.failures.has(`${table}.insert`)
                    ? { error: { message: 'x' }, data: null }
                    : { error: null, data: { id: 'deadline-1' } },
                ),
            }),
          });
        },
        update: (values: unknown) => ({
          eq: (_column: string, value: string) => {
            state.calls.push(`${table}.update ${value} ${JSON.stringify(values)}`);
            return {
              select: () => ({
                single: () =>
                  Promise.resolve(
                    state.failures.has(`${table}.update`)
                      ? { error: { message: 'x' }, data: null }
                      : { error: null, data: { id: value } },
                  ),
              }),
            };
          },
        }),
        delete: () => ({
          match: (columns: Record<string, string>) => {
            state.calls.push(`${table}.match ${JSON.stringify(columns)}`);
            return {
              select: () =>
                Promise.resolve({
                  error: state.failures.has(`${table}.delete`) ? { message: 'x' } : null,
                  data: state.deletedRows,
                }),
            };
          },
          eq: (_column: string, value: string) => {
            state.calls.push(`${table}.delete ${value}`);
            const result = outcome(`${table}.delete`);
            return Object.assign(result, {
              select: () =>
                Promise.resolve({
                  error: state.failures.has(`${table}.delete`) ? { message: 'x' } : null,
                  data: state.deletedRows,
                }),
            });
          },
        }),
      }),
      rpc: (name: string, params: unknown) => {
        state.calls.push(`rpc ${name} ${JSON.stringify(params)}`);
        return Promise.resolve(
          state.failures.has(`rpc.${name}`)
            ? { error: { message: 'x', code: state.rpcCode }, data: null }
            : { error: null, data: name === 'create_invitation' ? 'tok-1' : null },
        );
      },
      storage: {
        from: () => ({
          upload: (path: string, _content: Blob, options: { contentType: string }) => {
            state.calls.push(`upload ${path} ${options.contentType}`);
            return outcome('upload');
          },
          remove: (paths: string[]) => {
            state.calls.push(`remove ${paths.join(',')}`);
            return outcome('remove');
          },
        }),
      },
    }),
}));

const {
  acceptInvitation,
  addLink,
  createInvitation,
  createContract,
  createPerson,
  removeLink,
  updatePerson,
  createDeadline,
  createDocument,
  createHome,
  deleteDocument,
  linkBill,
  recordFact,
  recordUsage,
  terminateContract,
} = await import('./writers');

const membership = { memberId: 'm-luca', familyId: 'fam', role: 'owner' as const };

const draft: DocumentDraft = {
  title: 'Passaporto Ludovica',
  category: 'identity',
  visibility: 'shared',
  subjectId: 'm-ludovica',
  sensitive: true,
  issuedOn: null,
  expiresOn: '2031-01-01',
  sharedWith: ['m-nicole'],
  file: { name: 'Passaporto.PDF', size: 4, type: 'application/pdf' },
};

const content = new Blob(['%PDF']);
const create = (input: DocumentDraft = draft) =>
  createDocument(membership, input, content, () => 'doc-1');

describe('createDocument', () => {
  beforeEach(() => {
    state.calls.length = 0;
    state.failures.clear();
  });

  it('links the document to a contract when it is a bill', async () => {
    await create({ ...draft, contractId: 'c-luce' });
    expect(state.calls[0]).toContain('"contract_id":"c-luce"');
    state.calls.length = 0;
    await create({ ...draft, contractId: null });
    expect(state.calls[0]).not.toContain('contract_id');
  });

  it('records the document, uploads its file and shares it', async () => {
    expect(await create()).toEqual({ ok: true, id: 'doc-1' });
    expect(state.calls).toHaveLength(3);
    expect(state.calls[0]).toContain('documents.insert');
    expect(state.calls[0]).toContain('"owner_id":"m-luca"');
    expect(state.calls[0]).toContain('"path":"fam/doc-1/passaporto.pdf"');
    expect(state.calls[1]).toBe('upload fam/doc-1/passaporto.pdf application/pdf');
    expect(state.calls[2]).toBe(
      'document_shares.insert [{"document_id":"doc-1","family_id":"fam","member_id":"m-nicole"}]',
    );
  });

  it('skips sharing when nobody is chosen', async () => {
    await create({ ...draft, visibility: 'family', sensitive: false, sharedWith: [] });
    expect(state.calls).toHaveLength(2);
  });

  it('stops before uploading when the database refuses the document', async () => {
    state.failures.add('documents.insert');
    expect(await create()).toEqual({ ok: false, reason: 'database' });
    expect(state.calls).toHaveLength(1);
  });

  it('removes the document again when the upload fails', async () => {
    state.failures.add('upload');
    expect(await create()).toEqual({ ok: false, reason: 'storage' });
    expect(state.calls.at(-1)).toBe('documents.delete doc-1');
  });

  it('removes file and document when sharing fails', async () => {
    state.failures.add('document_shares.insert');
    expect(await create()).toEqual({ ok: false, reason: 'database' });
    expect(state.calls.slice(-2)).toEqual([
      'remove fam/doc-1/passaporto.pdf',
      'documents.delete doc-1',
    ]);
  });
});

describe('deleteDocument', () => {
  const file = { path: 'fam/d1/a.pdf', name: 'a.pdf', size: 1, type: 'application/pdf' };

  beforeEach(() => {
    state.calls.length = 0;
    state.failures.clear();
    state.deletedRows = [{ id: 'd1' }];
  });

  it('removes the file before the document', async () => {
    expect(await deleteDocument('d1', file)).toEqual({ ok: true, id: 'd1' });
    expect(state.calls).toEqual(['remove fam/d1/a.pdf', 'documents.delete d1']);
  });

  it('keeps the document when its file cannot be removed', async () => {
    state.failures.add('remove');
    expect(await deleteDocument('d1', file)).toEqual({ ok: false, reason: 'storage' });
    expect(state.calls).toEqual(['remove fam/d1/a.pdf']);
  });

  it('reports a document that could not be deleted', async () => {
    state.deletedRows = [];
    expect(await deleteDocument('d1', null)).toEqual({ ok: false, reason: 'database' });
  });

  it('reports a database error', async () => {
    state.failures.add('documents.delete');
    expect(await deleteDocument('d1', null)).toEqual({ ok: false, reason: 'database' });
  });
});

describe('createDeadline', () => {
  beforeEach(() => {
    state.calls.length = 0;
    state.failures.clear();
  });

  it('adds a deadline linked to the document', async () => {
    expect(
      await createDeadline(membership, 'doc-1', {
        title: 'Pagare la bolletta',
        dueOn: '2026-12-20',
        amountCents: 8735,
        recurrence: 'yearly',
        autoPay: true,
      }),
    ).toEqual({ ok: true, id: 'deadline-1' });
    expect(state.calls[0]).toBe(
      'deadlines.insert {"family_id":"fam","document_id":"doc-1","created_by":"m-luca","title":"Pagare la bolletta","due_on":"2026-12-20","amount_cents":8735,"recurrence":"yearly","auto_pay":true}',
    );
  });

  it('reports a refused deadline', async () => {
    state.failures.add('deadlines.insert');
    expect(
      await createDeadline(membership, 'doc-1', {
        title: 'x',
        dueOn: '2026-12-20',
        amountCents: null,
        recurrence: 'none',
        autoPay: false,
      }),
    ).toEqual({ ok: false, reason: 'database' });
  });
});

describe('recordUsage', () => {
  beforeEach(() => {
    state.calls.length = 0;
    state.failures.clear();
  });

  const usage = {
    provider: 'deepseek',
    model: 'deepseek-flash',
    purpose: 'read_document' as const,
    outcome: 'ok' as const,
    tokens: { cachedInput: 640, uncachedInput: 260, output: 120 },
    costUsd: 0.00011292,
    peak: false,
    durationMs: 1500,
  };

  it('stores tokens and cost for the member who asked', async () => {
    expect(await recordUsage(membership, usage)).toBe(true);
    expect(state.calls[0]).toBe(
      'ai_usage.insert {"family_id":"fam","member_id":"m-luca","purpose":"read_document","provider":"deepseek","model":"deepseek-flash","outcome":"ok","cached_input_tokens":640,"uncached_input_tokens":260,"output_tokens":120,"cost_usd":0.00011292,"peak":false,"duration_ms":1500}',
    );
  });

  it('reports a refused record', async () => {
    state.failures.add('ai_usage.insert');
    expect(await recordUsage(membership, usage)).toBe(false);
  });
});

describe('linkBill', () => {
  beforeEach(() => {
    state.calls.length = 0;
    state.failures.clear();
  });

  it('links a document to a contract', async () => {
    expect(await linkBill('doc-1', 'c-luce')).toEqual({ ok: true, id: 'doc-1' });
    expect(state.calls[0]).toBe('documents.update doc-1 {"contract_id":"c-luce"}');
  });

  it('reports a refused update', async () => {
    state.failures.add('documents.update');
    expect(await linkBill('doc-1', 'c-luce')).toEqual({ ok: false, reason: 'database' });
  });
});

describe('createContract and createHome', () => {
  beforeEach(() => {
    state.calls.length = 0;
    state.failures.clear();
  });

  const contract = {
    kind: 'internet' as const,
    provider: 'FibraCasa',
    reference: null,
    startsOn: null,
    endsOn: null,
    autoRenew: true,
    noticeDays: 30,
    installmentCents: 2990,
    frequency: 'monthly' as const,
    installments: 24,
    nextDueOn: '2026-12-16',
    paymentMethod: null,
    highlights: ['Vincolo di 24 mesi'],
    homeId: 'h-main',
    memberId: null,
  };

  it('files a contract under the document', async () => {
    expect(await createContract(membership, 'doc-1', contract)).toEqual({
      ok: true,
      id: 'deadline-1',
    });
    expect(state.calls[0]).toContain(
      'contracts.insert {"family_id":"fam","document_id":"doc-1","home_id":"h-main"',
    );
    expect(state.calls[0]).toContain('"highlights":["Vincolo di 24 mesi"],"created_by":"m-luca"}');
  });

  it('closes a contract on the day the letter sets', async () => {
    expect(await terminateContract('doc-9', { contractId: 'c-gas', on: '2027-01-31' })).toEqual({
      ok: true,
      id: 'c-gas',
    });
    expect(state.calls[0]).toBe(
      'contracts.update c-gas {"terminated_on":"2027-01-31","termination_document_id":"doc-9"}',
    );
    state.failures.add('contracts.update');
    expect(await terminateContract('doc-9', { contractId: 'c-gas', on: '2027-01-31' })).toEqual({
      ok: false,
      reason: 'database',
    });
  });

  it('adds a home', async () => {
    expect(
      await createHome(membership, {
        name: 'Casa',
        address: 'Via dei Mille 12, Milano',
        place: { ref: 'osm:N:1', latitude: 45.464211, longitude: 9.191383 },
        isPrimary: true,
      }),
    ).toEqual({ ok: true, id: 'deadline-1' });
    expect(state.calls[0]).toBe(
      'homes.insert {"family_id":"fam","name":"Casa","address":"Via dei Mille 12, Milano","latitude":45.464211,"longitude":9.191383,"place_ref":"osm:N:1","is_primary":true,"created_by":"m-luca"}',
    );
    await createHome(membership, { name: 'Mare', address: null, place: null, isPrimary: false });
    expect(state.calls[1]).toBe(
      'homes.insert {"family_id":"fam","name":"Mare","address":null,"latitude":null,"longitude":null,"place_ref":null,"is_primary":false,"created_by":"m-luca"}',
    );
  });

  it('reports refused rows', async () => {
    state.failures.add('contracts.insert');
    state.failures.add('homes.insert');
    expect(await createContract(membership, 'doc-1', contract)).toEqual({
      ok: false,
      reason: 'database',
    });
    expect(
      await createHome(membership, { name: 'x', address: null, place: null, isPrimary: false }),
    ).toEqual({
      ok: false,
      reason: 'database',
    });
  });

  it('adds a person without an account', async () => {
    expect(await createPerson(membership, { name: 'Ludovica', birthDate: '2022-12-20' })).toEqual({
      ok: true,
      id: 'deadline-1',
    });
    expect(state.calls[0]).toBe(
      'family_members.insert {"family_id":"fam","display_name":"Ludovica","birth_date":"2022-12-20"}',
    );
    state.failures.add('family_members.insert');
    expect(await createPerson(membership, { name: 'x', birthDate: null })).toEqual({
      ok: false,
      reason: 'database',
    });
  });

  it('corrects the name and birth date of a person', async () => {
    expect(await updatePerson('m3', { name: 'Edoardo', birthDate: '2019-08-30' })).toEqual({
      ok: true,
      id: 'm3',
    });
    expect(state.calls[0]).toBe(
      'family_members.update m3 {"display_name":"Edoardo","birth_date":"2019-08-30"}',
    );
    state.failures.add('family_members.update');
    expect(await updatePerson('m3', { name: 'x', birthDate: null })).toEqual({
      ok: false,
      reason: 'database',
    });
  });

  it('links people through relations and guardianships', async () => {
    const relation = {
      table: 'relation',
      relation: { fromId: 'a', toId: 'b', kind: 'parent' },
    } as const;
    const guardianship = { table: 'guardianship', guardianId: 'a', wardId: 'b' } as const;
    expect(await addLink(membership, relation)).toEqual({ ok: true });
    expect(await addLink(membership, guardianship)).toEqual({ ok: true });
    expect(state.calls).toEqual([
      'family_relations.insert {"family_id":"fam","from_id":"a","to_id":"b","kind":"parent"}',
      'guardianships.insert {"family_id":"fam","guardian_id":"a","ward_id":"b"}',
    ]);
  });

  it('tells a rule violation from a failure', async () => {
    const relation = {
      table: 'relation',
      relation: { fromId: 'a', toId: 'b', kind: 'parent' },
    } as const;
    state.failures.add('family_relations.insert');
    expect(await addLink(membership, relation)).toEqual({ ok: false, reason: 'database' });
    state.failures.add('check');
    expect(await addLink(membership, relation)).toEqual({ ok: false, reason: 'rejected' });
  });

  it('removes a link and notices when nothing was removed', async () => {
    const relation = {
      table: 'relation',
      relation: { fromId: 'a', toId: 'b', kind: 'partner' },
    } as const;
    const guardianship = { table: 'guardianship', guardianId: 'a', wardId: 'b' } as const;
    expect(await removeLink(relation)).toEqual({ ok: true });
    expect(await removeLink(guardianship)).toEqual({ ok: true });
    expect(state.calls).toEqual([
      'family_relations.match {"from_id":"a","to_id":"b","kind":"partner"}',
      'guardianships.match {"guardian_id":"a","ward_id":"b"}',
    ]);
    state.deletedRows = [];
    expect(await removeLink(relation)).toEqual({ ok: false, reason: 'database' });
    state.deletedRows = [{ id: 'x' }];
    state.failures.add('family_relations.delete');
    expect(await removeLink(relation)).toEqual({ ok: false, reason: 'database' });
  });
});

describe('recordFact', () => {
  beforeEach(() => {
    state.calls.length = 0;
    state.failures.clear();
  });

  const input = {
    subjectId: 'm1',
    documentId: 'd1',
    module: 'work',
    kind: 'payslip.net_monthly',
    text: null,
    number: 1850,
    unit: 'EUR',
    validFrom: '2026-11-01',
    validTo: null,
    status: 'documented' as const,
  };

  it('records a first version with its provenance', async () => {
    expect(await recordFact(membership, input)).toEqual({ ok: true, id: 'deadline-1' });
    expect(state.calls[0]).toBe(
      'facts.insert {"family_id":"fam","created_by":"m-luca","subject_id":"m1","document_id":"d1","module":"work","kind":"payslip.net_monthly","value_text":null,"value_number":1850,"unit":"EUR","valid_from":"2026-11-01","valid_to":null,"status":"documented","version":1,"supersedes":null}',
    );
  });

  it('continues an earlier version and reports a failure', async () => {
    await recordFact(membership, input, { version: 2, supersedes: 'f1' });
    expect(state.calls[0]).toContain('"version":2,"supersedes":"f1"');
    state.failures.add('facts.insert');
    expect(await recordFact(membership, input)).toEqual({ ok: false, reason: 'database' });
  });
});

describe('invitations', () => {
  beforeEach(() => {
    state.calls.length = 0;
    state.failures.clear();
    state.rpcCode = '';
  });

  const invite = { email: 'nonna@example.it', name: 'Nonna', role: 'viewer' as const };

  it('creates an invitation and hands back its token', async () => {
    expect(await createInvitation(membership, invite)).toEqual({ ok: true, token: 'tok-1' });
    expect(state.calls[0]).toBe(
      'rpc create_invitation {"target_family":"fam","invitee_email":"nonna@example.it","invitee_name":"Nonna","invitee_role":"viewer"}',
    );
  });

  it('tells a duplicate, a refusal and a failure apart', async () => {
    state.failures.add('rpc.create_invitation');
    state.rpcCode = '23505';
    expect(await createInvitation(membership, invite)).toEqual({ ok: false, reason: 'duplicate' });
    state.rpcCode = '42501';
    expect(await createInvitation(membership, invite)).toEqual({ ok: false, reason: 'forbidden' });
    state.rpcCode = 'XX000';
    expect(await createInvitation(membership, invite)).toEqual({ ok: false, reason: 'database' });
  });

  it('accepts an invitation by its token', async () => {
    expect(await acceptInvitation('tok-1')).toBe(true);
    expect(state.calls[0]).toBe('rpc accept_invitation {"token":"tok-1"}');
    state.failures.add('rpc.accept_invitation');
    expect(await acceptInvitation('tok-1')).toBe(false);
  });
});
