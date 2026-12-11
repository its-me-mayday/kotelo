export type RelationKind = 'parent' | 'partner';

export interface Relation {
  readonly fromId: string;
  readonly toId: string;
  readonly kind: RelationKind;
}

export interface Guardianship {
  readonly guardianId: string;
  readonly wardId: string;
}

export interface Person {
  readonly id: string;
  readonly displayName: string;
  readonly birthDate: string | null;
  readonly hasAccount: boolean;
}

export type Kinship =
  'self' | 'partner' | 'child' | 'parent' | 'sibling' | 'grandchild' | 'grandparent' | 'other';

export const parentsOf = (id: string, relations: readonly Relation[]): readonly string[] =>
  relations
    .filter((relation) => relation.kind === 'parent' && relation.toId === id)
    .map((relation) => relation.fromId);

export const childrenOf = (id: string, relations: readonly Relation[]): readonly string[] =>
  relations
    .filter((relation) => relation.kind === 'parent' && relation.fromId === id)
    .map((relation) => relation.toId);

export const partnersOf = (id: string, relations: readonly Relation[]): readonly string[] =>
  relations
    .filter(
      (relation) => relation.kind === 'partner' && (relation.fromId === id || relation.toId === id),
    )
    .map((relation) => (relation.fromId === id ? relation.toId : relation.fromId));

export const kinshipOf = (
  viewerId: string,
  personId: string,
  relations: readonly Relation[],
): Kinship => {
  if (viewerId === personId) {
    return 'self';
  }
  if (partnersOf(viewerId, relations).includes(personId)) {
    return 'partner';
  }
  const viewerParents = parentsOf(viewerId, relations);
  const personParents = parentsOf(personId, relations);
  if (viewerParents.includes(personId)) {
    return 'parent';
  }
  if (personParents.includes(viewerId)) {
    return 'child';
  }
  if (personParents.some((parent) => viewerParents.includes(parent))) {
    return 'sibling';
  }
  if (viewerParents.some((parent) => parentsOf(parent, relations).includes(personId))) {
    return 'grandparent';
  }
  if (personParents.some((parent) => parentsOf(parent, relations).includes(viewerId))) {
    return 'grandchild';
  }
  return 'other';
};

export const ageOn = (birthDate: string | null, today: string): number | null => {
  if (birthDate === null) {
    return null;
  }
  const born = new Date(`${birthDate}T00:00:00Z`);
  const now = new Date(`${today}T00:00:00Z`);
  let years = now.getUTCFullYear() - born.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < born.getUTCMonth() ||
    (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() < born.getUTCDate());
  if (beforeBirthday) {
    years -= 1;
  }
  return Math.max(0, years);
};

export const isMinorOn = (birthDate: string | null, today: string): boolean => {
  const age = ageOn(birthDate, today);
  return age !== null && age < 18;
};

export interface FamilyPerson extends Person {
  readonly age: number | null;
  readonly kinship: Kinship;
  readonly parents: readonly string[];
  readonly partners: readonly string[];
  readonly children: readonly string[];
  readonly guardians: readonly string[];
}

export interface FamilyView {
  readonly generations: readonly (readonly FamilyPerson[])[];
  readonly byId: ReadonlyMap<string, FamilyPerson>;
}

const levelsOf = (
  people: readonly Person[],
  relations: readonly Relation[],
): Map<string, number> => {
  const levels = new Map<string, number>();
  const settle = (id: string, stack: readonly string[]): number => {
    const known = levels.get(id);
    if (known !== undefined) {
      return known;
    }
    if (stack.includes(id)) {
      return 0;
    }
    const parents = parentsOf(id, relations);
    const level =
      parents.length === 0 ? 0 : Math.max(...parents.map((p) => settle(p, [...stack, id]))) + 1;
    levels.set(id, level);
    return level;
  };
  people.forEach((person) => settle(person.id, []));
  people.forEach((person) => {
    partnersOf(person.id, relations).forEach((partner) => {
      const shared = Math.max(levels.get(person.id) ?? 0, levels.get(partner) ?? 0);
      levels.set(person.id, shared);
      levels.set(partner, shared);
    });
  });
  return levels;
};

const byAgeThenName = (first: FamilyPerson, second: FamilyPerson): number => {
  const firstBorn = first.birthDate ?? '9999-12-31';
  const secondBorn = second.birthDate ?? '9999-12-31';
  return firstBorn === secondBorn
    ? first.displayName.localeCompare(second.displayName)
    : firstBorn.localeCompare(secondBorn);
};

const coupled = (sorted: readonly FamilyPerson[]): readonly FamilyPerson[] => {
  const placed = new Set<string>();
  const ordered: FamilyPerson[] = [];
  sorted.forEach((person) => {
    if (placed.has(person.id)) {
      return;
    }
    placed.add(person.id);
    ordered.push(person);
    sorted
      .filter((other) => person.partners.includes(other.id) && !placed.has(other.id))
      .forEach((partner) => {
        placed.add(partner.id);
        ordered.push(partner);
      });
  });
  return ordered;
};

export const buildFamily = (
  people: readonly Person[],
  relations: readonly Relation[],
  guardianships: readonly Guardianship[],
  viewerId: string,
  today: string,
): FamilyView => {
  const levels = levelsOf(people, relations);
  const known = new Set(people.map((person) => person.id));
  const only = (ids: readonly string[]): readonly string[] => ids.filter((id) => known.has(id));
  const detailed = people.map((person): FamilyPerson => ({
    ...person,
    age: ageOn(person.birthDate, today),
    kinship: kinshipOf(viewerId, person.id, relations),
    parents: only(parentsOf(person.id, relations)),
    partners: only(partnersOf(person.id, relations)),
    children: only(childrenOf(person.id, relations)),
    guardians: isMinorOn(person.birthDate, today)
      ? only(
          guardianships
            .filter((guardianship) => guardianship.wardId === person.id)
            .map((guardianship) => guardianship.guardianId),
        )
      : [],
  }));
  const depth = Math.max(-1, ...detailed.map((person) => levels.get(person.id) ?? 0));
  const generations = Array.from({ length: depth + 1 }, (_, level) =>
    coupled(
      detailed.filter((person) => (levels.get(person.id) ?? 0) === level).sort(byAgeThenName),
    ),
  ).filter((generation) => generation.length > 0);
  return { generations, byId: new Map(detailed.map((person) => [person.id, person])) };
};

export interface FamilyBranch {
  readonly members: readonly FamilyPerson[];
  readonly children: readonly FamilyBranch[];
}

export const buildBranches = (view: FamilyView): readonly FamilyBranch[] => {
  const people = view.generations.flat();
  const unitIndex = new Map<string, number>();
  const units: FamilyPerson[][] = [];
  people.forEach((person) => {
    if (unitIndex.has(person.id)) {
      return;
    }
    const members: FamilyPerson[] = [];
    const queue = [person];
    while (queue.length > 0) {
      const next = queue.shift();
      if (next === undefined || unitIndex.has(next.id)) {
        continue;
      }
      unitIndex.set(next.id, units.length);
      members.push(next);
      next.partners.forEach((id) => {
        const partner = view.byId.get(id);
        if (partner !== undefined) {
          queue.push(partner);
        }
      });
    }
    units.push(members);
  });
  const parentUnit = (members: readonly FamilyPerson[]): number | undefined => {
    const parent = members.flatMap((member) => member.parents).find((id) => unitIndex.has(id));
    return parent === undefined ? undefined : unitIndex.get(parent);
  };
  const childrenOfUnit = new Map<number, number[]>();
  const roots: number[] = [];
  units.forEach((members, index) => {
    const parent = parentUnit(members);
    if (parent === undefined || parent === index) {
      roots.push(index);
    } else {
      childrenOfUnit.set(parent, [...(childrenOfUnit.get(parent) ?? []), index]);
    }
  });
  const seen = new Set<number>();
  const grow = (index: number): FamilyBranch => {
    seen.add(index);
    return {
      members: units[index] ?? [],
      children: (childrenOfUnit.get(index) ?? []).filter((child) => !seen.has(child)).map(grow),
    };
  };
  const branches = roots.map(grow);
  units.forEach((_, index) => {
    if (!seen.has(index)) {
      branches.push(grow(index));
    }
  });
  return branches;
};
