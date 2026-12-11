import { beforeEach, describe, expect, it, vi } from 'vitest';

interface QueryResult {
  readonly data: unknown;
  readonly error: { message: string } | null;
}

const state = vi.hoisted(() => ({
  user: null as { id: string; email?: string } | null,
  results: new Map<string, QueryResult>(),
  calls: [] as string[],
  signed: [] as { error: { message: string } | null; data: { signedUrl: string } }[],
}));

const builder = (table: string) => {
  const chain = {
    select: (columns: string) => {
      state.calls.push(`${table}.select(${columns.split(',')[0] ?? ''})`);
      return chain;
    },
    eq: (column: string, value: string) => {
      state.calls.push(`${table}.eq(${column},${value})`);
      return chain;
    },
    or: (filter: string) => {
      state.calls.push(`${table}.or(${filter})`);
      return chain;
    },
    is: () => chain,
    like: () => chain,
    in: () => chain,
    limit: () => chain,
    order: () => chain,
    maybeSingle: () => Promise.resolve(state.results.get(table)),
    overrideTypes: () => Promise.resolve(state.results.get(table)),
  };
  return chain;
};

vi.mock('./server-client', () => ({
  supabaseServerClient: () =>
    Promise.resolve({
      auth: { getUser: () => Promise.resolve({ data: { user: state.user } }) },
      from: builder,
      storage: {
        from: () => ({
          createSignedUrl: (path: string, _seconds: number, options?: { download: string }) =>
            Promise.resolve(
              state.signed.shift() ?? {
                error: null,
                data: { signedUrl: `signed:${path}:${options?.download ?? 'view'}` },
              },
            ),
        }),
      },
    }),
}));

const {
  fileLinks,
  loadContracts,
  loadDeadlines,
  loadDocument,
  loadDocuments,
  loadBills,
  loadUnlinkedBills,
  loadHomes,
  loadGuardianships,
  loadMembers,
  loadRelations,
  loadViewer,
} = await import('./readers');

describe('readers', () => {
  beforeEach(() => {
    state.user = null;
    state.results.clear();
    state.calls.length = 0;
  });

  it('returns no viewer when nobody is signed in', async () => {
    expect(await loadViewer()).toBeNull();
  });

  it('returns the member name of the signed in user', async () => {
    state.user = { id: 'u1', email: 'anna@kotelo.local' };
    state.results.set('family_members', {
      data: { id: 'm1', family_id: 'f1', role: 'owner', display_name: 'Anna' },
      error: null,
    });

    expect(await loadViewer()).toEqual({
      userId: 'u1',
      displayName: 'Anna',
      membership: { memberId: 'm1', familyId: 'f1', role: 'owner' },
      profile: { name: null, picture: null, birthDate: null },
    });
  });

  it('falls back to the email when the user has no active membership', async () => {
    state.user = { id: 'u2', email: 'frank@kotelo.local' };
    state.results.set('family_members', { data: null, error: null });

    expect(await loadViewer()).toEqual({
      userId: 'u2',
      displayName: 'frank@kotelo.local',
      membership: null,
      profile: { name: null, picture: null, birthDate: null },
    });
  });

  it('falls back to an empty name without email', async () => {
    state.user = { id: 'u3' };
    state.results.set('family_members', { data: null, error: null });

    expect((await loadViewer())?.displayName).toBe('');
  });

  it('loads and maps deadlines', async () => {
    state.results.set('deadlines', {
      data: [
        {
          id: 'x1',
          title: 'Bollo',
          due_on: '2026-12-31',
          recurrence: 'yearly',
          amount_cents: 100,
          document_id: null,
          completed_at: null,
          documents: null,
        },
      ],
      error: null,
    });

    expect((await loadDeadlines()).map((deadline) => deadline.title)).toEqual(['Bollo']);
    expect(state.calls).toEqual(['deadlines.select(id)']);
  });

  it('fails loudly when deadlines cannot be loaded', async () => {
    state.results.set('deadlines', { data: null, error: { message: 'boom' } });

    await expect(loadDeadlines()).rejects.toThrow('deadlines could not be loaded: boom');
  });

  it('loads and maps documents', async () => {
    state.results.set('documents', {
      data: [
        {
          id: 'd1',
          title: 'Bolletta',
          category: 'bill',
          visibility: 'family',
          sensitive: false,
          expires_on: null,
          created_at: '2026-12-01T10:00:00Z',
          subject: null,
        },
      ],
      error: null,
    });

    expect((await loadDocuments()).map((document) => document.title)).toEqual(['Bolletta']);
  });

  it('fails loudly when documents cannot be loaded', async () => {
    state.results.set('documents', { data: null, error: { message: 'denied' } });

    await expect(loadDocuments()).rejects.toThrow('documents could not be loaded: denied');
  });

  it('loads one document with its details', async () => {
    state.results.set('documents', {
      data: {
        id: 'd1',
        title: 'Passaporto',
        category: 'identity',
        visibility: 'personal',
        sensitive: true,
        expires_on: null,
        created_at: '2026-12-01T10:00:00Z',
        subject: null,
        owner_id: 'm1',
        subject_id: 'm4',
        issued_on: null,
        metadata: {},
        owner: { display_name: 'Luca' },
        document_shares: [],
      },
      error: null,
    });

    expect((await loadDocument('d1'))?.ownerName).toBe('Luca');
  });

  it('returns nothing for a document the viewer may not see', async () => {
    state.results.set('documents', { data: null, error: null });

    expect(await loadDocument('hidden')).toBeNull();
  });

  it('fails loudly when a document cannot be loaded', async () => {
    state.results.set('documents', { data: null, error: { message: 'bad id' } });

    await expect(loadDocument('oops')).rejects.toThrow('document could not be loaded: bad id');
  });

  it('loads the family members', async () => {
    state.results.set('family_members', {
      data: [{ id: 'm3', display_name: 'Edoardo', user_id: null, birth_date: '2019-08-30' }],
      error: null,
    });

    expect(await loadMembers()).toEqual([
      { id: 'm3', displayName: 'Edoardo', hasAccount: false, birthDate: '2019-08-30' },
    ]);
  });

  it('loads who is whose parent or partner', async () => {
    state.results.set('family_relations', {
      data: [{ from_id: 'm1', to_id: 'm3', kind: 'parent' }],
      error: null,
    });

    expect(await loadRelations()).toEqual([{ fromId: 'm1', toId: 'm3', kind: 'parent' }]);
  });

  it('fails loudly when relations cannot be loaded', async () => {
    state.results.set('family_relations', { data: null, error: { message: 'nope' } });

    await expect(loadRelations()).rejects.toThrow('relations could not be loaded: nope');
  });

  it('loads who guards whom', async () => {
    state.results.set('guardianships', {
      data: [{ guardian_id: 'm1', ward_id: 'm3' }],
      error: null,
    });

    expect(await loadGuardianships()).toEqual([{ guardianId: 'm1', wardId: 'm3' }]);
  });

  it('fails loudly when guardianships cannot be loaded', async () => {
    state.results.set('guardianships', { data: null, error: { message: 'nope' } });

    await expect(loadGuardianships()).rejects.toThrow('guardianships could not be loaded: nope');
  });

  it('fails loudly when members cannot be loaded', async () => {
    state.results.set('family_members', { data: null, error: { message: 'nope' } });

    await expect(loadMembers()).rejects.toThrow('members could not be loaded: nope');
  });

  it('signs short lived links to view and download a file', async () => {
    expect(await fileLinks('f/d/a.pdf', 'a.pdf')).toEqual({
      view: 'signed:f/d/a.pdf:view',
      download: 'signed:f/d/a.pdf:a.pdf',
    });
  });

  it('returns no links when signing fails', async () => {
    state.signed.push({ error: { message: 'denied' }, data: { signedUrl: '' } });

    expect(await fileLinks('f/d/a.pdf', 'a.pdf')).toBeNull();
  });

  it('loads the bills of contracts with the amount of their deadline', async () => {
    const id = '11111111-1111-4111-8111-111111111111';
    state.results.set('documents', {
      data: [
        {
          id: 'd1',
          contract_id: id,
          category: 'bill.electricity',
          title: 'Bolletta ottobre',
          issued_on: '2026-10-20',
          created_at: '2026-10-21T08:00:00Z',
        },
      ],
      error: null,
    });
    state.results.set('deadlines', {
      data: [{ document_id: 'd1', amount_cents: 8735 }],
      error: null,
    });

    expect(await loadBills([id])).toEqual([
      {
        id: 'd1',
        contractId: id,
        group: 'bill',
        title: 'Bolletta ottobre',
        date: '2026-10-20',
        amountCents: 8735,
      },
    ]);
  });

  it('loads the bills that belong to no contract yet, with what their deadline says', async () => {
    state.results.set('documents', {
      data: [
        {
          id: 'd1',
          contract_id: null,
          title: 'Fattura',
          issued_on: '2026-10-20',
          created_at: '2026-10-21T08:00:00Z',
        },
      ],
      error: null,
    });
    state.results.set('deadlines', {
      data: [{ document_id: 'd1', amount_cents: 100, title: 'Energia Verde' }],
      error: null,
    });

    expect(await loadUnlinkedBills()).toEqual([
      { id: 'd1', title: 'Fattura', date: '2026-10-20', clue: 'Fattura Energia Verde' },
    ]);
  });

  it('loads no loose bills when there are none, and fails loudly on errors', async () => {
    state.results.set('documents', { data: [], error: null });
    expect(await loadUnlinkedBills()).toEqual([]);
    state.results.set('documents', { data: null, error: { message: 'no' } });
    await expect(loadUnlinkedBills()).rejects.toThrow('bills could not be loaded');
    state.results.set('documents', {
      data: [
        {
          id: 'd',
          contract_id: null,
          title: 't',
          issued_on: null,
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
      error: null,
    });
    state.results.set('deadlines', { data: null, error: { message: 'no' } });
    await expect(loadUnlinkedBills()).rejects.toThrow('bills could not be loaded');
  });

  it('loads no bills without contracts or when there are none', async () => {
    expect(await loadBills(['not-an-id'])).toEqual([]);
    state.results.set('documents', { data: [], error: null });
    expect(await loadBills(['22222222-2222-4222-8222-222222222222'])).toEqual([]);
  });

  it('fails loudly when bills cannot be loaded', async () => {
    const id = '33333333-3333-4333-8333-333333333333';
    state.results.set('documents', { data: null, error: { message: 'no' } });
    await expect(loadBills([id])).rejects.toThrow('bills could not be loaded');
    state.results.set('documents', {
      data: [
        {
          id: 'd',
          contract_id: id,
          title: 't',
          issued_on: null,
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
      error: null,
    });
    state.results.set('deadlines', { data: null, error: { message: 'no' } });
    await expect(loadBills([id])).rejects.toThrow('bills could not be loaded');
  });

  it('loads the homes', async () => {
    state.results.set('homes', {
      data: [{ id: 'h1', name: 'Casa', address: null, is_primary: true }],
      error: null,
    });

    expect(await loadHomes()).toEqual([{ id: 'h1', name: 'Casa', address: null, isPrimary: true }]);
  });

  it('loads the place a home is anchored to', async () => {
    state.results.set('homes', {
      data: [
        {
          id: 'h1',
          name: 'Casa',
          address: 'Via dei Mille 12, Milano',
          is_primary: true,
          latitude: '45.464211',
          longitude: 9.191383,
          place_ref: 'osm:N:1',
        },
        {
          id: 'h2',
          name: 'Mare',
          address: null,
          is_primary: false,
          latitude: 44,
          longitude: null,
          place_ref: 'x',
        },
      ],
      error: null,
    });

    expect(await loadHomes()).toEqual([
      {
        id: 'h1',
        name: 'Casa',
        address: 'Via dei Mille 12, Milano',
        isPrimary: true,
        place: { ref: 'osm:N:1', latitude: 45.464211, longitude: 9.191383 },
      },
      { id: 'h2', name: 'Mare', address: null, isPrimary: false },
    ]);
  });

  it('loads contracts, all or for one document', async () => {
    state.results.set('contracts', {
      data: [
        {
          id: 'c1',
          document_id: 'd1',
          home_id: 'h1',
          member_id: null,
          kind: 'gas',
          provider: 'Gas Nord',
          reference: null,
          starts_on: null,
          ends_on: null,
          auto_renew: true,
          notice_days: null,
          installment_cents: '11240',
          frequency: 'bimonthly',
          installments: null,
          next_due_on: null,
          highlights: null,
          documents: null,
        },
      ],
      error: null,
    });

    expect(await loadContracts()).toEqual([
      expect.objectContaining({
        provider: 'Gas Nord',
        installmentCents: 11240,
        highlights: [],
        documentTitle: '',
      }),
    ]);
    await loadContracts('0f6d9b52-2c4e-4d55-9c8b-1d2e3f405162');
    expect(state.calls).toContain(
      'contracts.or(document_id.eq.0f6d9b52-2c4e-4d55-9c8b-1d2e3f405162,termination_document_id.eq.0f6d9b52-2c4e-4d55-9c8b-1d2e3f405162)',
    );
    expect(await loadContracts('x),id.neq.(0')).toEqual([]);
  });

  it('fails loudly when homes or contracts cannot be loaded', async () => {
    state.results.set('homes', { data: null, error: { message: 'no' } });
    state.results.set('contracts', { data: null, error: { message: 'no' } });

    await expect(loadHomes()).rejects.toThrow('homes could not be loaded: no');
    await expect(loadContracts()).rejects.toThrow('contracts could not be loaded: no');
  });
});
