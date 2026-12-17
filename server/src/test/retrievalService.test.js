import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/pineconeService.js', () => ({
  queryVectors: vi.fn(),
  fetchVectorsByIds: vi.fn()
}));
vi.mock('../services/bm25Service.js', () => ({
  searchBM25: vi.fn()
}));

import { hybridRetrieve } from '../services/retrievalService.js';
import { queryVectors, fetchVectorsByIds } from '../services/pineconeService.js';
import { searchBM25 } from '../services/bm25Service.js';

const semanticMatches = [
  { id: 'c1', score: 0.9, metadata: { pageNumber: 1, text: 'text' } },
  { id: 'c2', score: 0.8, metadata: { pageNumber: 1, text: 'text' } },
  { id: 'c3', score: 0.7, metadata: { pageNumber: 1, text: 'text' } }
];

const keywordMatches = [
  { chunkId: 'c2', score: 0.9, pageNumber: 1 },
  { chunkId: 'c4', score: 0.5, pageNumber: 1 }
];

const fetchResult = {
  c1: { id: 'c1', metadata: { text: 'text1' } },
  c2: { id: 'c2', metadata: { text: 'text2' } },
  c3: { id: 'c3', metadata: { text: 'text3' } }
};

beforeEach(() => {
  queryVectors.mockResolvedValue(semanticMatches);
  searchBM25.mockReturnValue(keywordMatches);
  fetchVectorsByIds.mockResolvedValue(fetchResult);
});

describe('hybridRetrieve', () => {
  it('returns promptChunks.length <= topK', async () => {
    const result = await hybridRetrieve({
      namespace: 'test',
      queryEmbedding: Array(768).fill(0),
      questionText: 'test query',
      chunks: [],
      topK: 3
    });
    expect(result.promptChunks.length).toBeLessThanOrEqual(3);
  });

  it('promptChunks have used:true and discarded entries have used:false', async () => {
    const result = await hybridRetrieve({
      namespace: 'test',
      queryEmbedding: Array(768).fill(0),
      questionText: 'test query',
      chunks: [],
      topK: 3
    });
    result.allChunks.forEach(chunk => {
      if (result.promptChunks.some(p => p.chunkId === chunk.chunkId)) {
        expect(chunk.used).toBe(true);
      } else {
        expect(chunk.used).toBe(false);
      }
    });
  });

  it('promptChunks are sorted by combinedScore descending', async () => {
    const result = await hybridRetrieve({
      namespace: 'test',
      queryEmbedding: Array(768).fill(0),
      questionText: 'test query',
      chunks: [],
      topK: 3
    });
    if (result.promptChunks.length > 1) {
      expect(result.promptChunks[0].combinedScore).toBeGreaterThanOrEqual(result.promptChunks[1].combinedScore);
    }
  });

  it('latencyMs is present and >= 0', async () => {
    const result = await hybridRetrieve({
      namespace: 'test',
      queryEmbedding: Array(768).fill(0),
      questionText: 'test query',
      chunks: [],
      topK: 3
    });
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('totalRetrieved equals all unique candidates (c1, c2, c3, c4 = 4)', async () => {
    const result = await hybridRetrieve({
      namespace: 'test',
      queryEmbedding: Array(768).fill(0),
      questionText: 'test query',
      chunks: [],
      topK: 3
    });
    expect(result.totalRetrieved).toBe(4);
  });
});
