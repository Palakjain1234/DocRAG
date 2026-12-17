import 'dotenv/config';
import { embedText, embedChunks } from '../src/services/embeddingService.js';

try {
  const v = await embedText('hello world');
  console.log('OK — query embedding length:', v.length);
  const docs = await embedChunks([
    { chunkId: 'a', text: 'The quick brown fox jumps over the lazy dog.', pageNumber: 1 },
    { chunkId: 'b', text: 'Retrieval augmented generation combines search with generation.', pageNumber: 1 }
  ]);
  console.log('OK — document embeddings:', docs.map(d => d.embedding.length).join(', '));
} catch (err) {
  console.error('FAILED:', err.message);
  process.exit(1);
}
