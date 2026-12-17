// Gemini embeddings via the Generative Language REST API.
// The previously used LangChain class silently returned empty vectors when the
// model was unavailable (text-embedding-004 has been retired), which surfaced
// as opaque downstream Pinecone errors. Calling the API directly lets us
// validate every response.
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const MODEL = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
const DIM = Number(process.env.GEMINI_EMBEDDING_DIM || 768);
const BATCH_SIZE = 90; // batchEmbedContents request cap safety margin

const headers = () => ({
  'x-goog-api-key': process.env.GEMINI_API_KEY,
  'Content-Type': 'application/json'
});

const embedSingle = async (text, taskType = 'RETRIEVAL_QUERY') => {
  const res = await fetch(`${API_BASE}/models/${MODEL}:embedContent`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({
      model: `models/${MODEL}`,
      content: { parts: [{ text }] },
      taskType,
      outputDimensionality: DIM
    })
  });
  if (!res.ok) throw new Error(`Gemini embedContent failed (${res.status}): ${await res.text()}`);
  const data = await res.json();
  const values = data?.embedding?.values;
  if (!Array.isArray(values) || values.length !== DIM) {
    throw new Error(`Gemini returned an invalid embedding (length ${values?.length}, expected ${DIM}). Check GEMINI_API_KEY.`);
  }
  return values;
};

const embedBatch = async (texts, taskType = 'RETRIEVAL_DOCUMENT') => {
  const out = [];
  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const slice = texts.slice(i, i + BATCH_SIZE);
    const res = await fetch(`${API_BASE}/models/${MODEL}:batchEmbedContents`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({
        requests: slice.map((text) => ({
          model: `models/${MODEL}`,
          content: { parts: [{ text }] },
          taskType,
          outputDimensionality: DIM
        }))
      })
    });
    if (!res.ok) throw new Error(`Gemini batchEmbedContents failed (${res.status}): ${await res.text()}`);
    const data = await res.json();
    const embeddings = data?.embeddings;
    if (!Array.isArray(embeddings) || embeddings.length !== slice.length) {
      throw new Error('Gemini returned a malformed batch embedding response.');
    }
    embeddings.forEach((e, j) => {
      const values = e?.values;
      if (!Array.isArray(values) || values.length !== DIM) {
        throw new Error(`Gemini returned an empty/short embedding for chunk ${i + j} (length ${values?.length}, expected ${DIM}). Check GEMINI_API_KEY.`);
      }
      out.push(values);
    });
  }
  return out;
};

export const embedText = (text) => embedSingle(text, 'RETRIEVAL_QUERY');
export const embedChunks = async (chunks) => {
  const vectors = await embedBatch(chunks.map((c) => c.text));
  return chunks.map((chunk, i) => ({ ...chunk, embedding: vectors[i] }));
};
