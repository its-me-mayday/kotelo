export const brandColors = {
  forest: '#1f4f46',
  paper: '#f5efe3',
  amber: '#e8a33d',
} as const;

export const oivaPalette: Readonly<Record<string, string>> = {
  o: '#5c2a12',
  O: '#d9782b',
  H: '#f2a64b',
  C: brandColors.paper,
  K: '#1b1b1b',
  W: '#ffffff',
  A: '#b07a3c',
  a: '#6b4423',
};

export const oivaRows: readonly string[] = [
  '................',
  '...o.......ooo..',
  '..oOo....ooHHHo.',
  '..oOOo..oHHOOOOo',
  '.oOOOOooHHOOOOOo',
  'oOOOOOOoHOOooOOo',
  'oOWKOOOoOOo..oOo',
  'oOKKOOOoOOo.oOOo',
  '.ooOOCCooOOooOo.',
  '.aaaoCCOooOOOOo.',
  'aaaaaCCOOooOOo..',
  'oAAAoCCOOOOOOo..',
  'oAAAoCCCOOOOo...',
  '.oooCCCCOOOOo...',
  '..oOOooOOOoo....',
  '...oo..ooo......',
];

export const oivaEyelidRows: readonly string[] = oivaRows.map((_, y) => {
  if (y === 6) {
    return '..OO............';
  }
  return y === 7 ? '..oo............' : '................';
});

export interface PixelRun {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly color: string;
}

export const toPixelRuns = (
  rows: readonly string[],
  palette: Readonly<Record<string, string>>,
): PixelRun[] =>
  rows.flatMap((row, y) => {
    const runs: PixelRun[] = [];
    let x = 0;
    while (x < row.length) {
      const color = palette[row.charAt(x)];
      let end = x + 1;
      while (end < row.length && row.charAt(end) === row.charAt(x)) {
        end += 1;
      }
      if (color !== undefined) {
        runs.push({ x, y, width: end - x, color });
      }
      x = end;
    }
    return runs;
  });
