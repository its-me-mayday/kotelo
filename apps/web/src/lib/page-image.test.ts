import { describe, expect, it } from 'vitest';
import { isPdf, maxPageSide, pageImageName, pageScale } from './page-image';

describe('pageScale', () => {
  it('fits the longest side to the limit', () => {
    expect(pageScale(595, 842)).toBeCloseTo(maxPageSide / 842);
    expect(pageScale(1000, 500, 500)).toBe(0.5);
  });

  it('falls back to no scaling for an empty page', () => {
    expect(pageScale(0, 0)).toBe(1);
  });
});

describe('pageImageName', () => {
  it('names the image after the document', () => {
    expect(pageImageName('2023-SET.pdf')).toBe('2023-SET-page-1.jpg');
    expect(pageImageName('cedolino')).toBe('cedolino-page-1.jpg');
    expect(pageImageName('.pdf')).toBe('.pdf-page-1.jpg');
    expect(pageImageName('')).toBe('page-page-1.jpg');
  });
});

describe('isPdf', () => {
  it('recognises a pdf by type or, without a type, by name', () => {
    expect(isPdf({ type: 'application/pdf', name: 'a' })).toBe(true);
    expect(isPdf({ type: '', name: 'A.PDF' })).toBe(true);
    expect(isPdf({ type: 'image/png', name: 'a.pdf' })).toBe(false);
    expect(isPdf({ type: '', name: 'a.png' })).toBe(false);
  });
});
