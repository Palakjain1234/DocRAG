import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { embedText, embedChunks } from '../services/embeddingService.js';

describe('embeddingService', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('embedText POSTs to embedContent with taskType RETRIEVAL_QUERY and outputDimensionality 768', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ embedding: { values: Array(768).fill(0.1) } })
    });
    vi.stubGlobal('fetch', mockFetch);

    await embedText('hello');

    expect(mockFetch).toHaveBeenCalledOnce();
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toContain('embedContent');
    const body = JSON.parse(options.body);
    expect(body.taskType).toBe('RETRIEVAL_QUERY');
    expect(body.outputDimensionality).toBe(768);
  });

  it('embedChunks POSTs to batchEmbedContents with taskType RETRIEVAL_DOCUMENT', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ embeddings: [{ values: Array(768).fill(0.2) }] })
    });
    vi.stubGlobal('fetch', mockFetch);

    const chunks = [{ chunkId: 'c1', text: 'hello world', pageNumber: 1 }];
    await embedChunks(chunks);

    expect(mockFetch).toHaveBeenCalledOnce();
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toContain('batchEmbedContents');
    const body = JSON.parse(options.body);
    expect(body.requests[0].taskType).toBe('RETRIEVAL_DOCUMENT');
  });

  it('embedChunks batches at 90-request cap: 95 chunks triggers 2 fetch calls', async () => {
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ embeddings: Array(90).fill({ values: Array(768).fill(0.1) }) })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ embeddings: Array(5).fill({ values: Array(768).fill(0.1) }) })
      });
    vi.stubGlobal('fetch', mockFetch);

    const chunks = Array.from({ length: 95 }, (_, i) => ({
      chunkId: `c${i}`,
      text: `text number ${i}`,
      pageNumber: 1
    }));
    await embedChunks(chunks);

    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('throws when embedding length is 0', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ embedding: { values: [] } })
    });
    vi.stubGlobal('fetch', mockFetch);

    await expect(embedText('test')).rejects.toThrow();
  });
});
