import 'dotenv/config';
import mongoose from 'mongoose';
await mongoose.connect(process.env.MONGODB_URI);
const Document = (await import('../src/models/Document.js')).default;

// Simulate exactly what chatController does
const docId = '6b22357c72d845d0f8dd6a3b';
const question = 'Is this resume good for google?';

const doc = await Document.findOne({ _id: docId });
console.log('Found doc:', doc?.originalName);
console.log('Namespace:', doc?.pineconeNamespace);
console.log('Chunks count:', doc?.chunks?.length);

const { embedText } = await import('../src/services/embeddingService.js');
const { hybridRetrieve } = await import('../src/services/retrievalService.js');

const qEmbed = await embedText(question);
const retrieval = await hybridRetrieve({
  namespace: doc.pineconeNamespace,
  queryEmbedding: qEmbed,
  questionText: question,
  chunks: doc.chunks,
  topK: 5
});

console.log('\nRetrieved:', retrieval.totalRetrieved, 'Used:', retrieval.usedInPrompt);
retrieval.promptChunks.forEach((c, i) => {
  console.log(`\nChunk ${i+1}: text_length=${c.text?.length} score=${c.combinedScore?.toFixed(3)}`);
  console.log('Text preview:', c.text?.slice(0, 150));
});

await mongoose.disconnect();
