import 'dotenv/config';
import { Pinecone } from '@pinecone-database/pinecone';
import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGODB_URI);
const Document = (await import('../src/models/Document.js')).default;
const doc = await Document.findOne({ originalName: 'PalakResume.pdf' }).lean();

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
const index = pc.index(process.env.PINECONE_INDEX_NAME).namespace(doc.pineconeNamespace);

const ids = doc.chunks.map(c => c.chunkId);
console.log('fetching ids:', ids);
const result = await index.fetch(ids);
console.log('result keys:', Object.keys(result));
console.log('records keys:', Object.keys(result.records || {}));
const first = Object.values(result.records || {})[0];
console.log('first record keys:', Object.keys(first || {}));
console.log('first record:', JSON.stringify(first, null, 2).slice(0, 300));
await mongoose.disconnect();
