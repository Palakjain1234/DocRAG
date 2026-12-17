import { Pinecone } from '@pinecone-database/pinecone';
const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

export const upsertVectors = async (namespace, vectors) => {
  if (!vectors.length) throw new Error('Nothing to upsert: no chunks were produced for this document.');
  const index = pc.index(process.env.PINECONE_INDEX_NAME).namespace(namespace);
  await index.upsert(vectors.map((v) => ({
    id: v.chunkId,
    values: v.embedding,
    metadata: { text: v.text, pageNumber: v.pageNumber ?? 0, chunkId: v.chunkId }
  })));
};

export const queryVectors = async (namespace, queryEmbedding, topK = 10) => {
  const index = pc.index(process.env.PINECONE_INDEX_NAME).namespace(namespace);
  const result = await index.query({ vector: queryEmbedding, topK, includeMetadata: true });
  return result.matches;
};

export const fetchVectorsByIds = async (namespace, ids) => {
  const index = pc.index(process.env.PINECONE_INDEX_NAME).namespace(namespace);
  const result = await index.fetch(ids);
  return result.records;
};

export const deleteNamespace = async (namespace) => {
  const index = pc.index(process.env.PINECONE_INDEX_NAME).namespace(namespace);
  await index.deleteAll();
};
