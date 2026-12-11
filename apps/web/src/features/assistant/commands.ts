import { scoreMatch } from '../../lib/search';

export type CommandKind = 'page' | 'document' | 'deadline';

export interface Command {
  readonly id: string;
  readonly kind: CommandKind;
  readonly label: string;
  readonly keywords: string;
  readonly href: string;
}

export interface CommandSource {
  readonly pages: readonly { readonly label: string; readonly href: string }[];
  readonly documents: readonly {
    readonly id: string;
    readonly title: string;
    readonly category: string;
  }[];
  readonly deadlines: readonly {
    readonly id: string;
    readonly title: string;
    readonly dueOn: string;
  }[];
}

const maxResults = 8;

export const buildCommands = (source: CommandSource): Command[] => [
  ...source.pages.map((page) => ({
    id: `page:${page.href}`,
    kind: 'page' as const,
    label: page.label,
    keywords: '',
    href: page.href,
  })),
  ...source.documents.map((document) => ({
    id: `document:${document.id}`,
    kind: 'document' as const,
    label: document.title,
    keywords: document.category.replaceAll('.', ' '),
    href: `/documents?q=${encodeURIComponent(document.title)}`,
  })),
  ...source.deadlines.map((deadline) => ({
    id: `deadline:${deadline.id}`,
    kind: 'deadline' as const,
    label: deadline.title,
    keywords: deadline.dueOn,
    href: `/today#${deadline.id}`,
  })),
];

export const searchCommands = (commands: readonly Command[], query: string): Command[] => {
  if (query.trim() === '') {
    return commands.filter((command) => command.kind === 'page');
  }
  return commands
    .map((command, index) => ({
      command,
      index,
      score: Math.max(
        scoreMatch(command.label, query) * 2,
        scoreMatch(`${command.label} ${command.keywords}`, query),
      ),
    }))
    .filter((entry) => entry.score > 0)
    .sort((first, second) => second.score - first.score || first.index - second.index)
    .slice(0, maxResults)
    .map((entry) => entry.command);
};
