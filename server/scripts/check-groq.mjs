import 'dotenv/config';
import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const start = Date.now();
try {
  const stream = await groq.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: 'You are a helpful assistant.' },
      { role: 'user', content: 'Answer in one short sentence: what is retrieval augmented generation?' }
    ],
    stream: true
  });
  let full = '';
  let chunkCount = 0;
  const keys = new Set();
  for await (const chunk of stream) {
    chunkCount++;
    const d = chunk.choices?.[0]?.delta || {};
    Object.keys(d).forEach(k => keys.add(k));
    if (d.content) full += d.content;
    if (d.reasoning) full += `[reasoning:${d.reasoning.slice(0, 20)}]`;
  }
  console.log('model:', model);
  console.log('elapsedMs:', Date.now() - start, 'chunks:', chunkCount);
  console.log('delta keys seen:', [...keys].join(','));
  console.log('content length:', full.length);
  console.log('content:', full.slice(0, 300));
} catch (err) {
  console.error('FAILED:', err.status, err.message);
  process.exit(1);
}
