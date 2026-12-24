import { expect, it } from 'vitest';
import { loadPaperSize, PAPER_SIZE_KEY, savePaperSize } from './paperSize';

it('starts with the region’s paper and remembers a choice', () => {
  const data = new Map<string, string>();
  const store = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
  expect(loadPaperSize(store, 'en-US')).toBe('letter');
  expect(loadPaperSize(store, 'tr-TR')).toBe('a4');
  expect(loadPaperSize(null, 'en')).toBe('a4');
  savePaperSize(store, 'a4');
  expect(loadPaperSize(store, 'en-US')).toBe('a4');
  data.set(PAPER_SIZE_KEY, 'toString');
  expect(loadPaperSize(store, 'en-US')).toBe('letter');
});
