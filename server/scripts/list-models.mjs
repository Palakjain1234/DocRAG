import 'dotenv/config';

const key = process.env.GEMINI_API_KEY;
const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
  headers: { 'x-goog-api-key': key }
});
if (!res.ok) {
  console.error('ListModels FAILED:', res.status, await res.text());
  process.exit(1);
}
const data = await res.json();
const models = (data.models || []).map(m => ({
  name: m.name,
  methods: (m.supportedGenerationMethods || []).join(',')
}));
console.log(JSON.stringify(models, null, 2));
