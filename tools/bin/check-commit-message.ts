import { readFileSync } from 'node:fs';
import { validateCommitMessage } from '../src/commit-message.ts';

const [, , messageFile] = process.argv;

if (messageFile === undefined) {
  process.stderr.write('usage: check-commit-message <message-file>\n');
  process.exit(2);
}

const errors = validateCommitMessage(readFileSync(messageFile, 'utf8'));

if (errors.length > 0) {
  errors.forEach((error) => {
    process.stderr.write(`commit message: ${error}\n`);
  });
  process.exit(1);
}
