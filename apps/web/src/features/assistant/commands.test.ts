import { describe, expect, it } from 'vitest';
import { buildCommands, searchCommands, type CommandSource } from './commands';

const source: CommandSource = {
  pages: [
    { label: 'Today', href: '/today' },
    { label: 'Documents', href: '/documents' },
  ],
  documents: [
    { id: 'd1', title: 'Bolletta luce novembre', category: 'bill.electricity' },
    { id: 'd2', title: 'Bollo auto', category: 'vehicle.tax' },
  ],
  deadlines: [{ id: 'x1', title: 'Pagare il bollo auto', dueOn: '2026-12-31' }],
};

describe('buildCommands', () => {
  it('creates navigation, document and deadline commands', () => {
    const commands = buildCommands(source);

    expect(commands.map((command) => [command.kind, command.href])).toEqual([
      ['page', '/today'],
      ['page', '/documents'],
      ['document', '/documents?q=Bolletta%20luce%20novembre'],
      ['document', '/documents?q=Bollo%20auto'],
      ['deadline', '/today#x1'],
    ]);
  });
});

describe('searchCommands', () => {
  it('shows pages only for an empty query', () => {
    expect(searchCommands(buildCommands(source), '').map((command) => command.label)).toEqual([
      'Today',
      'Documents',
    ]);
  });

  it('ranks the best matches first across kinds', () => {
    const results = searchCommands(buildCommands(source), 'bollo');

    expect(results.map((command) => command.label)).toEqual(['Bollo auto', 'Pagare il bollo auto']);
  });

  it('matches document categories as keywords', () => {
    expect(
      searchCommands(buildCommands(source), 'electricity').map((command) => command.label),
    ).toEqual(['Bolletta luce novembre']);
  });

  it('limits the number of results', () => {
    const many: CommandSource = {
      pages: [],
      documents: Array.from({ length: 20 }, (_, index) => ({
        id: String(index),
        title: `Bolletta ${String(index)}`,
        category: 'bill',
      })),
      deadlines: [],
    };

    expect(searchCommands(buildCommands(many), 'bolletta')).toHaveLength(8);
  });
});
