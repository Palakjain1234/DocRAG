import 'dotenv/config';
import { Pinecone } from '@pinecone-database/pinecone';

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
const name = process.env.PINECONE_INDEX_NAME;
try {
  await pc.createIndex({
    name,
    dimension: 768,
    metric: 'cosine',
    spec: { serverless: { cloud: 'aws', region: 'us-east-1' } }
  });
  console.log(`Index "${name}" created (dimension 768, metric cosine). Waiting for readiness...`);
  await pc.waitForIndexReady?.(name);
  console.log('Index ready.');
} catch (err) {
  console.error('FAILED:', err.message);
  process.exit(1);
}
