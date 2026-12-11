import { describe, expect, it } from 'vitest';
import { validateCommitMessage } from './commit-message.ts';

describe('validateCommitMessage', () => {
  it('accepts a conventional header', () => {
    expect(validateCommitMessage('feat(domain): add email value object\n')).toEqual([]);
  });

  it('accepts a breaking change marker and a body', () => {
    const message = 'refactor(ports)!: rename file store\n\nThe port now returns a result.\n';

    expect(validateCommitMessage(message)).toEqual([]);
  });

  it('ignores git comment lines', () => {
    expect(validateCommitMessage('fix: handle empty input\n# Please enter the message\n')).toEqual(
      [],
    );
  });

  it('rejects a header that is not conventional', () => {
    expect(validateCommitMessage('Added stuff')).toEqual([
      'header must match "type(scope): subject"',
    ]);
  });

  it('rejects an unknown type', () => {
    expect(validateCommitMessage('feature: add login')).toContain('unknown type "feature"');
  });

  it('rejects a subject starting with an upper-case letter', () => {
    expect(validateCommitMessage('feat: Add login')).toContain('subject must start in lower case');
  });

  it('rejects a subject ending with a period', () => {
    expect(validateCommitMessage('feat: add login.')).toContain(
      'subject must not end with a period',
    );
  });

  it('rejects a header longer than 100 characters', () => {
    expect(validateCommitMessage(`feat: ${'a'.repeat(100)}`)).toContain(
      'header must be at most 100 characters',
    );
  });

  it('requires a blank line between header and body', () => {
    expect(validateCommitMessage('feat: add login\nbody text')).toContain(
      'body must be separated from the header by a blank line',
    );
  });

  it('rejects co-author trailers in any case', () => {
    const message = 'feat: add login\n\nco-authored-by: Someone <someone@example.com>\n';

    expect(validateCommitMessage(message)).toContain('co-author trailers are not allowed');
  });

  it('rejects an empty message', () => {
    expect(validateCommitMessage('# only a comment\n')).toEqual(['message must not be empty']);
  });
});
