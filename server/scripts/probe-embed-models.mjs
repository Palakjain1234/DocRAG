import 'dotenv/config';

const key = process.env.GEMINI_API_KEY;
const candidates = [
  'models/text-embedding-004',
  'models/gemini-embedding-001',
  'models/gemini-embedding-3072',
  'models/embedding-001'
];
for (const model of candidates) {
  for (const version of ['v1beta', 'v1']) {
    const url = `https://generativelanguage.googleapis.com/${version}/${model}:embedContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: { parts: [{ text: 'hello' }] } })
    });
    const body = await res.text();
    let dims = null;
    try { dims = JSON.parse(body)?.embedding?.values?.length ?? null; } catch {}
    console.log(`${model} [${version}] -> ${res.status}${dims ? ` dims=${dims}` : ''}`);
    if (dims) console.log('  WORKS');
  }
}
