import 'dotenv/config';
import mongoose from 'mongoose';
await mongoose.connect(process.env.MONGODB_URI);
const { default: Document } = await import('../src/models/Document.js');
const doc = await Document.findOne({ _id: '6b22357c72d845d0f8dd6a3b' }).lean();
console.log('Doc:', doc?.originalName, 'NS:', doc?.pineconeNamespace, 'Chunks:', doc?.chunks?.length);
// Check if chunks have text
if (doc?.chunks?.length) {
  console.log('First chunk text length:', doc.chunks[0].text?.length ?? 0);
  console.log('First chunk text preview:', doc.chunks[0].text?.slice(0, 100));
}
await mongoose.disconnect();
