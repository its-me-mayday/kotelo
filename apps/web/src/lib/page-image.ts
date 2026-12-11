export const maxPageSide = 2000;

export const pageScale = (width: number, height: number, maxSide: number = maxPageSide): number => {
  const longest = Math.max(width, height);
  return longest <= 0 ? 1 : maxSide / longest;
};

export const pageImageName = (name: string): string => {
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  return `${base === '' ? 'page' : base}-page-1.jpg`;
};

export const isPdf = (file: { readonly type: string; readonly name: string }): boolean =>
  file.type === 'application/pdf' || (file.type === '' && /\.pdf$/i.test(file.name));
