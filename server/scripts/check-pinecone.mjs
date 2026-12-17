import 'dotenv/config';
import { Pinecone } from '@pinecone-database/pinecone';

const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
const name = process.env.PINECONE_INDEX_NAME;
try {
  const desc = await pc.describeIndex(name);
  console.log(JSON.stringify({
    name: desc.name,
    dimension: desc.dimension,
    metric: desc.metric,
    state: desc.status?.state
  }, null, 2));
} catch (err) {
  console.error('FAILED:', err.message);
  process.exit(1);
}
