import { describe, it, expect } from 'vitest';
import { searchBM25 } from '../services/bm25Service.js';

const makeChunks = (texts) =>
  texts.map((text, i) => ({ chunkId: `chunk-${i}`, text, pageNumber: i + 1 }));

describe('searchBM25', () => {
  it('returns results with scores between 0 and 1', () => {
    const chunks = makeChunks(['the quick brown fox', 'jumped over the lazy dog', 'hello world test']);
    const results = searchBM25(chunks, 'fox');
    expect(results.length).toBeGreaterThan(0);
    results.forEach(r => {
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(1);
    });
  });

  it('top result has score 1.0 (normalized)', () => {
    const chunks = makeChunks(['the quick brown fox', 'jumped over the lazy dog', 'hello world test']);
    const results = searchBM25(chunks, 'fox');
    expect(results[0].score).toBe(1);
  });

  it('topK truncates results to 2 from 5-chunk corpus', () => {
    const chunks = makeChunks([
      'alpha beta gamma',
      'delta epsilon zeta',
      'eta theta iota',
      'kappa lambda mu',
      'nu xi omicron alpha'
    ]);
    const results = searchBM25(chunks, 'alpha', 2);
    expect(results).toHaveLength(2);
  });

  it('returns empty array for empty corpus', () => {
    expect(searchBM25([], 'test')).toEqual([]);
  });

  it('returns empty array for unmatched query term', () => {
    const chunks = makeChunks(['hello world', 'foo bar baz']);
    const results = searchBM25(chunks, 'xyzzy123notintext');
    expect(results).toEqual([]);
  });
});
