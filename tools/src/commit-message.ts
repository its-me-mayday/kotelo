const allowedTypes = new Set([
  'build',
  'chore',
  'ci',
  'docs',
  'feat',
  'fix',
  'perf',
  'refactor',
  'revert',
  'style',
  'test',
]);

const maxHeaderLength = 100;
const headerPattern = /^(?<type>[a-z]+)(?:\([a-z0-9-]+\))?!?: (?<subject>.+)$/;
const coAuthorPattern = /^co-authored-by:/im;

const meaningfulLines = (raw: string): string[] => {
  const lines = raw.split('\n').filter((line) => !line.startsWith('#'));
  while (lines.length > 0 && lines.at(-1)?.trim() === '') {
    lines.pop();
  }
  return lines;
};

const headerErrors = (header: string): string[] => {
  const match = headerPattern.exec(header);
  const type = match?.groups?.type;
  const subject = match?.groups?.subject;
  if (type === undefined || subject === undefined) {
    return ['header must match "type(scope): subject"'];
  }
  return [
    ...(allowedTypes.has(type) ? [] : [`unknown type "${type}"`]),
    ...(/^[a-z0-9]/.test(subject) ? [] : ['subject must start in lower case']),
    ...(subject.endsWith('.') ? ['subject must not end with a period'] : []),
    ...(header.length > maxHeaderLength
      ? [`header must be at most ${String(maxHeaderLength)} characters`]
      : []),
  ];
};

export const validateCommitMessage = (raw: string): string[] => {
  const lines = meaningfulLines(raw);
  const [header, separator] = lines;
  if (header === undefined || header.trim() === '') {
    return ['message must not be empty'];
  }
  const message = lines.join('\n');
  return [
    ...headerErrors(header),
    ...(separator !== undefined && separator.trim() !== ''
      ? ['body must be separated from the header by a blank line']
      : []),
    ...(coAuthorPattern.test(message) ? ['co-author trailers are not allowed'] : []),
  ];
};
