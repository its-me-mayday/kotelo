import { describe, expect, it } from 'vitest';
import type { Translate } from '../../i18n/i18n';
import { kinshipLabels } from './labels';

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
