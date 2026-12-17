import lunr from 'lunr';

const buildIndex = (chunks) =>
  lunr(function () {
    this.ref('chunkId');
    this.field('text');
    chunks.forEach(c => this.add({ chunkId: c.chunkId, text: c.text }));
  });

// Returns up to topK results with scores normalised 0-1
export const searchBM25 = (chunks, query, topK = 10) => {
  if (!chunks.length) return [];
  const idx = buildIndex(chunks);
  let results;
  try { results = idx.search(query); } catch { results = []; }
  if (!results.length) return [];
  const maxScore = results[0].score || 1;
  return results.slice(0, topK).map(r => {
    const chunk = chunks.find(c => c.chunkId === r.ref);
    return { chunkId: r.ref, score: r.score / maxScore, pageNumber: chunk?.pageNumber ?? 0 };
  });
};
