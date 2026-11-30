import { describe, expect, it } from 'vitest';
import { pageRange } from './pagination';

describe('pagination', () => {
  it('says which stretch a page shows and how many pages there are', () => {
    expect(pageRange(1, 30, 30, 41)).toEqual({ page: 1, pageCount: 2, from: 1, to: 30 });
    expect(pageRange(2, 30, 11, 41)).toEqual({ page: 2, pageCount: 2, from: 31, to: 41 });
  });

  it('keeps a single empty page, and no page count without a total', () => {
    expect(pageRange(1, 30, 0, 0)).toEqual({ page: 1, pageCount: 1, from: 0, to: 0 });
    expect(pageRange(3, 30, 30)).toEqual({ page: 3, pageCount: undefined, from: 61, to: 90 });
  });
});
