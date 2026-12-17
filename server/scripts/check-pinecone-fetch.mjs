import 'dotenv/config';
import { Pinecone } from '@pinecone-database/pinecone';
import mongoose from 'mongoose';

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

// Connect to mongo and find a document
await mongoose.connect(process.env.MONGODB_URI);
const Document = (await import('../src/models/Document.js')).default;

const doc = await Document.findOne({}).lean();
if (!doc) { console.log('No documents found'); process.exit(0); }

console.log('Doc:', doc.originalName);
console.log('Namespace:', doc.pineconeNamespace);
console.log('Chunks in Mongo:', doc.chunks?.length ?? 0);

// Query Pinecone
const { embedText } = await import('../src/services/embeddingService.js');
const v = await embedText('what is this document about');
const index = pc.index(process.env.PINECONE_INDEX_NAME).namespace(doc.pineconeNamespace);
const result = await index.query({ vector: v, topK: 3, includeMetadata: true });
console.log('\nPinecone query matches:', result.matches.length);
result.matches.forEach((m, i) => {
  console.log(`  match[${i}] id=${m.id} score=${m.score?.toFixed(3)} text_length=${m.metadata?.text?.length ?? 0}`);
  console.log(`  text preview: "${(m.metadata?.text || '').slice(0, 100)}"`);
});

// Now fetch by ID
if (result.matches.length > 0) {
  const ids = result.matches.map(m => m.id);
  const fetched = await index.fetch(ids);
  console.log('\nfetchVectorsByIds records:', Object.keys(fetched.records || {}).length);
  Object.values(fetched.records || {}).forEach((r, i) => {
    console.log(`  record[${i}] id=${r.id} text_length=${r.metadata?.text?.length ?? 0}`);
  });
}

await mongoose.disconnect();
