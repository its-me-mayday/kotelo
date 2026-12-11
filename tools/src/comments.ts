import ts from 'typescript';

export interface CommentFinding {
  readonly file: string;
  readonly line: number;
  readonly text: string;
}

const scriptKindFor = (file: string): ts.ScriptKind =>
  file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;

const collectCommentRanges = (sourceFile: ts.SourceFile): ts.CommentRange[] => {
  const text = sourceFile.getFullText();
  const ranges = new Map<number, ts.CommentRange>();
  const visit = (node: ts.Node): void => {
    const found = [
      ...(ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []),
      ...(ts.getTrailingCommentRanges(text, node.getEnd()) ?? []),
    ];
    found.forEach((range) => ranges.set(range.pos, range));
    node.getChildren(sourceFile).forEach(visit);
  };
  visit(sourceFile);
  return [...ranges.values()].sort((first, second) => first.pos - second.pos);
};

export const findComments = (file: string, content: string): CommentFinding[] => {
  const sourceFile = ts.createSourceFile(
    file,
    content,
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(file),
  );
  return collectCommentRanges(sourceFile).map((range) => ({
    file,
    line: sourceFile.getLineAndCharacterOfPosition(range.pos).line + 1,
    text: content.slice(range.pos, range.end).split('\n')[0] ?? '',
  }));
};
