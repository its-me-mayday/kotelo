import { describe, expect, it } from 'vitest';
import { readHomeForm } from './home-draft.js';

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.set(name, value);
  });
  return data;
};

describe('readHomeForm', () => {
  it('reads a name and an optional address', () => {
    expect(readHomeForm(form({ name: '  Casa   al mare ', address: 'Lungomare 3' }))).toEqual({
      ok: true,
      home: { name: 'Casa al mare', address: 'Lungomare 3' },
    });
    expect(readHomeForm(form({ name: 'Casa' }))).toEqual({
      ok: true,
      home: { name: 'Casa', address: null },
    });
  });

  it('asks for a name and short values', () => {
    expect(readHomeForm(form({ name: ' ' }))).toEqual({ ok: false, errors: { name: 'required' } });
    expect(readHomeForm(form({ name: 'x'.repeat(81), address: 'y'.repeat(201) }))).toEqual({
      ok: false,
      errors: { name: 'tooLong', address: 'tooLong' },
    });
  });
});
