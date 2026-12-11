import { describe, expect, it } from 'vitest';
import {
  ageOn,
  buildBranches,
  buildFamily,
  childrenOf,
  isMinorOn,
  kinshipOf,
  parentsOf,
  partnersOf,
  type Guardianship,
  type Person,
  type Relation,
} from './relations';

const today = '2026-12-11';

const person = (id: string, birthDate: string | null, hasAccount = false): Person => ({
  id,
  displayName: id.toUpperCase(),
  birthDate,
  hasAccount,
});

const people: readonly Person[] = [
  person('luca', '1992-05-10', true),
  person('nicole', '1993-02-01', true),
  person('edo', '2019-08-30'),
  person('ludo', '2022-12-20'),
  person('nonna', '1960-03-03'),
  person('zio', '1990-01-01'),
  person('amico', null),
];

const relations: readonly Relation[] = [
  { fromId: 'luca', toId: 'nicole', kind: 'partner' },
  { fromId: 'luca', toId: 'edo', kind: 'parent' },
  { fromId: 'nicole', toId: 'edo', kind: 'parent' },
  { fromId: 'luca', toId: 'ludo', kind: 'parent' },
  { fromId: 'nonna', toId: 'luca', kind: 'parent' },
  { fromId: 'nonna', toId: 'zio', kind: 'parent' },
];

const guardianships: readonly Guardianship[] = [
  { guardianId: 'luca', wardId: 'edo' },
  { guardianId: 'nicole', wardId: 'edo' },
  { guardianId: 'luca', wardId: 'ludo' },
];

describe('reading the relations', () => {
  it('finds parents, children and partners from either side', () => {
    expect(parentsOf('edo', relations)).toEqual(['luca', 'nicole']);
    expect(childrenOf('luca', relations)).toEqual(['edo', 'ludo']);
    expect(partnersOf('luca', relations)).toEqual(['nicole']);
    expect(partnersOf('nicole', relations)).toEqual(['luca']);
  });
});

describe('kinshipOf', () => {
  it('names how someone is related to whoever is looking', () => {
    expect(kinshipOf('luca', 'luca', relations)).toBe('self');
    expect(kinshipOf('luca', 'nicole', relations)).toBe('partner');
    expect(kinshipOf('nicole', 'luca', relations)).toBe('partner');
    expect(kinshipOf('luca', 'edo', relations)).toBe('child');
    expect(kinshipOf('edo', 'luca', relations)).toBe('parent');
    expect(kinshipOf('edo', 'ludo', relations)).toBe('sibling');
    expect(kinshipOf('luca', 'zio', relations)).toBe('sibling');
    expect(kinshipOf('nonna', 'edo', relations)).toBe('grandchild');
    expect(kinshipOf('edo', 'nonna', relations)).toBe('grandparent');
    expect(kinshipOf('nicole', 'nonna', relations)).toBe('other');
    expect(kinshipOf('luca', 'amico', relations)).toBe('other');
  });
});

describe('age', () => {
  it('counts whole years and waits for the birthday', () => {
    expect(ageOn('2019-08-30', today)).toBe(7);
    expect(ageOn('2022-12-20', today)).toBe(3);
    expect(ageOn('2022-12-11', today)).toBe(4);
    expect(ageOn('2030-01-01', today)).toBe(0);
    expect(ageOn(null, today)).toBeNull();
  });

  it('is a minor until the eighteenth birthday', () => {
    expect(isMinorOn('2008-12-11', today)).toBe(false);
    expect(isMinorOn('2008-12-12', today)).toBe(true);
    expect(isMinorOn(null, today)).toBe(false);
  });
});

describe('buildFamily', () => {
  const view = buildFamily(people, relations, guardianships, 'luca', today);

  it('lays the family out in generations, partners side by side', () => {
    expect(view.generations.map((row) => row.map((member) => member.id))).toEqual([
      ['nonna', 'amico'],
      ['zio', 'luca', 'nicole'],
      ['edo', 'ludo'],
    ]);
  });

  it('keeps a couple together even when a sibling is older than the partner', () => {
    const family = buildFamily(
      [person('a', '1990-01-01'), person('b', '1992-01-01'), person('c', '1991-01-01')],
      [{ fromId: 'a', toId: 'c', kind: 'partner' }],
      [],
      'a',
      today,
    );
    expect(family.generations[0]?.map((member) => member.id)).toEqual(['a', 'c', 'b']);
  });

  it('describes each person from the point of view of the viewer', () => {
    expect(view.byId.get('edo')).toMatchObject({
      age: 7,
      kinship: 'child',
      parents: ['luca', 'nicole'],
    });
    expect(view.byId.get('nicole')).toMatchObject({ kinship: 'partner', partners: ['luca'] });
    expect(view.byId.get('luca')).toMatchObject({ kinship: 'self', children: ['edo', 'ludo'] });
  });

  it('lists guardians only while the ward is a minor', () => {
    expect(view.byId.get('edo')?.guardians).toEqual(['luca', 'nicole']);
    const grown = buildFamily(
      [person('luca', '1992-05-10'), person('edo', '2005-01-01')],
      [{ fromId: 'luca', toId: 'edo', kind: 'parent' }],
      [{ guardianId: 'luca', wardId: 'edo' }],
      'luca',
      today,
    );
    expect(grown.byId.get('edo')?.guardians).toEqual([]);
  });

  it('keeps people without relations in the first generation', () => {
    expect(view.generations[0]?.map((member) => member.id)).toContain('nonna');
    const alone = buildFamily([person('amico', null)], [], [], 'amico', today);
    expect(alone.generations).toHaveLength(1);
  });

  it('survives an empty family and ignores relations to unknown people', () => {
    expect(buildFamily([], [], [], 'x', today).generations).toEqual([]);
    const stray = buildFamily(
      [person('luca', null)],
      [{ fromId: 'luca', toId: 'ghost', kind: 'parent' }],
      [],
      'luca',
      today,
    );
    expect(stray.byId.get('luca')?.children).toEqual([]);
  });

  it('does not loop on a corrupt cycle', () => {
    const cycle = buildFamily(
      [person('a', null), person('b', null)],
      [
        { fromId: 'a', toId: 'b', kind: 'parent' },
        { fromId: 'b', toId: 'a', kind: 'parent' },
      ],
      [],
      'a',
      today,
    );
    expect(cycle.byId.size).toBe(2);
  });
});

describe('buildBranches', () => {
  const ids = (branches: ReturnType<typeof buildBranches>): unknown =>
    branches.map((branch) => ({
      members: branch.members.map((member) => member.id),
      children: ids(branch.children),
    }));

  it('hangs children under their parents and keeps couples as one branch', () => {
    const view = buildFamily(people, relations, guardianships, 'luca', today);
    expect(ids(buildBranches(view))).toEqual([
      {
        members: ['nonna'],
        children: [
          {
            members: ['zio'],
            children: [],
          },
          {
            members: ['luca', 'nicole'],
            children: [
              { members: ['edo'], children: [] },
              { members: ['ludo'], children: [] },
            ],
          },
        ],
      },
      { members: ['amico'], children: [] },
    ]);
  });

  it('hangs a couple under the parents of either partner', () => {
    const view = buildFamily(
      [person('nonno', '1950-01-01'), person('a', '1980-01-01'), person('b', '1981-01-01')],
      [
        { fromId: 'nonno', toId: 'b', kind: 'parent' },
        { fromId: 'a', toId: 'b', kind: 'partner' },
      ],
      [],
      'a',
      today,
    );
    expect(ids(buildBranches(view))).toEqual([
      { members: ['nonno'], children: [{ members: ['a', 'b'], children: [] }] },
    ]);
  });

  it('never loses people caught in a corrupt cycle', () => {
    const view = buildFamily(
      [person('a', null), person('b', null)],
      [
        { fromId: 'a', toId: 'b', kind: 'parent' },
        { fromId: 'b', toId: 'a', kind: 'parent' },
      ],
      [],
      'a',
      today,
    );
    const flat = (branches: ReturnType<typeof buildBranches>): string[] =>
      branches.flatMap((branch) => [
        ...branch.members.map((member) => member.id),
        ...flat(branch.children),
      ]);
    expect(flat(buildBranches(view)).sort()).toEqual(['a', 'b']);
  });
});
