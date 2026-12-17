import { queryVectors, fetchVectorsByIds } from './pineconeService.js';
import { searchBM25 } from './bm25Service.js';

const rrfScore = (rank, k = 60) => 1 / (k + rank);

export const hybridRetrieve = async ({ namespace, queryEmbedding, questionText, chunks, topK = 5 }) => {
  const start = Date.now();

  const candidateCount = topK * 2;
  const [semanticMatches, keywordMatches] = await Promise.all([
    queryVectors(namespace, queryEmbedding, candidateCount),
    Promise.resolve(searchBM25(chunks, questionText, candidateCount))
  ]);

  const scoreMap = new Map();
  semanticMatches.forEach((m, rank) => {
    scoreMap.set(m.id, {
      chunkId: m.id,
      pageNumber: m.metadata.pageNumber ?? 0,
      semanticScore: m.score,
      semanticRRF: rrfScore(rank),
      keywordScore: 0,
      keywordRRF: 0
    });
  });
  keywordMatches.forEach((m, rank) => {
    if (scoreMap.has(m.chunkId)) {
      const e = scoreMap.get(m.chunkId);
      e.keywordScore = m.score;
      e.keywordRRF = rrfScore(rank);
    } else {
      scoreMap.set(m.chunkId, {
        chunkId: m.chunkId,
        pageNumber: m.pageNumber,
        semanticScore: 0,
        semanticRRF: 0,
        keywordScore: m.score,
        keywordRRF: rrfScore(rank)
      });
    }
  });

  const sorted = Array.from(scoreMap.values())
    .map(e => ({ ...e, combinedScore: 0.7 * e.semanticRRF + 0.3 * e.keywordRRF }))
    .sort((a, b) => b.combinedScore - a.combinedScore);

  const maxC = sorted[0]?.combinedScore || 1;
  const normalised = sorted.map(e => ({ ...e, combinedScore: e.combinedScore / maxC }));

  const promptEntries = normalised.slice(0, topK);
  const discardedEntries = normalised.slice(topK);

  let promptChunkTexts = {};
  try {
    const records = await fetchVectorsByIds(namespace, promptEntries.map(e => e.chunkId));
    Object.values(records).forEach(r => { promptChunkTexts[r.id] = r.metadata?.text ?? ''; });
  } catch (err) {
    console.error('[retrievalService] fetchVectorsByIds failed — prompt will use empty context:', err);
  }

  const allChunks = [
    ...promptEntries.map(e => ({ ...e, used: true })),
    ...discardedEntries.map(e => ({ ...e, used: false }))
  ];

  return {
    promptChunks: promptEntries.map(e => ({ ...e, text: promptChunkTexts[e.chunkId] ?? '' })),
    allChunks,
    totalRetrieved: allChunks.length,
    usedInPrompt: promptEntries.length,
    latencyMs: Date.now() - start
  };
};
