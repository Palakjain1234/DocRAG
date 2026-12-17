import { describe, it, expect } from 'vitest';
import { chunkText } from '../services/chunkingService.js';

describe('chunkText', () => {
  it('produces the correct chunk count for 2500-char text with chunkSize=1000 and overlap=200', () => {
    const text = 'a'.repeat(2500);
    const chunks = chunkText(text, 1000, 200);
    // stride = 1000 - 200 = 800; starts: 0, 800, 1600, 2400 — all < 2500 → 4 chunks
    expect(chunks).toHaveLength(4);
    // verify overlap: chunk 0 ends at 1000, chunk 1 starts at 800, overlap = 200 chars
    expect(chunks[0].text.length).toBe(1000);
    expect(chunks[1].text.length).toBe(1000);
  });

  it('returns empty array for empty string', () => {
    expect(chunkText('')).toEqual([]);
  });

  it('returns one chunk for text shorter than chunkSize', () => {
    const text = 'short text';
    const chunks = chunkText(text, 1000, 200);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toBe('short text');
  });

  it('pageNumber increases with position for long text', () => {
    const text = 'x'.repeat(7500);
    const chunks = chunkText(text);
    // With avgCharsPerPage=2500, chunks at higher start positions should have higher pageNumbers
    const firstPage = chunks[0].pageNumber;
    const lastPage = chunks[chunks.length - 1].pageNumber;
    expect(lastPage).toBeGreaterThan(firstPage);
  });
});
