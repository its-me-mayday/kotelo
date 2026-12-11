import { describe, expect, it } from 'vitest';
import type { Translate } from '../../i18n/i18n';
import { formLabels, kinshipLabels, linkLabels } from './labels';

const t: Translate = (key) => `<${key}>`;

describe('kinshipLabels', () => {
  it('labels everyone close to the viewer and leaves strangers blank', () => {
    const labels = kinshipLabels(
      'luca',
      ['luca', 'nicole', 'edo', 'amico'],
      [
        { fromId: 'luca', toId: 'nicole', kind: 'partner' },
        { fromId: 'luca', toId: 'edo', kind: 'parent' },
      ],
      t,
    );
    expect(labels).toEqual({
      luca: '<family.kinship.self>',
      nicole: '<family.kinship.partner>',
      edo: '<family.kinship.child>',
      amico: '',
    });
  });
});

describe('form labels', () => {
  const echo: Translate = (key, params) =>
    params === undefined ? `<${key}>` : `<${key}:${JSON.stringify(params)}>`;

  it('names every field, relation and problem', () => {
    const labels = formLabels(echo);
    expect(labels.name).toBe('<family.field.name>');
    expect(labels.relations.child).toBe('<family.relation.child>');
    expect(labels.problems.future).toBe('<family.problem.future>');
    expect(labels.failures.rejected).toBe('<family.failure.rejected>');
  });

  it('writes the sentence that links two people around the name', () => {
    const labels = linkLabels(echo, 'Edoardo');
    expect(labels.of).toBe('<family.link.of:{"name":"Edoardo"}>');
    expect(labels.roles.guardian).toBe('<family.link.guardian>');
    expect(labels.failures.database).toBe('<family.failure.database>');
  });
});
