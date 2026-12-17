import Document from '../models/Document.js';
import Message from '../models/Message.js';
import { embedText } from '../services/embeddingService.js';
import { hybridRetrieve } from '../services/retrievalService.js';
import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

export const sendMessage = async (req, res, next) => {
  let streaming = false;
  try {
    const { question } = req.query;
    if (!question || !question.trim()) {
      return res.status(400).json({ success: false, message: 'A question is required.' });
    }
    const doc = await Document.findOne({ _id: req.params.docId, userId: req.user._id });
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found' });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    streaming = true;

    const emit = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

    const questionEmbedding = await embedText(question);
    const retrieval = await hybridRetrieve({
      namespace: doc.pineconeNamespace,
      queryEmbedding: questionEmbedding,
      questionText: question,
      chunks: doc.chunks,
      topK: 5
    });

    emit({ type: 'metrics', retrieval: {
      allChunks: retrieval.allChunks,
      totalRetrieved: retrieval.totalRetrieved,
      usedInPrompt: retrieval.usedInPrompt,
      latencyMs: retrieval.latencyMs
    } });

    const history = await Message.find(
      { docId: doc._id, userId: req.user._id },
      null,
      { sort: { createdAt: -1 }, limit: 6 }
    ).then(msgs => msgs.reverse());

    const contextText = retrieval.promptChunks
      .map((c, i) => `[Chunk ${i + 1} | Page ${c.pageNumber}]\n${c.text}`)
      .join('\n\n---\n\n');

    const systemPrompt = `You are a helpful assistant that answers questions about documents. Use only the provided context. If the answer is not in the context, say so clearly. Format answers in clean Markdown only — never use raw HTML tags like <br>, <b>, or <div>. Use bullet points for lists, tables for comparisons, and blank lines to separate sections.\n\nContext:\n${contextText}`;

    const llmMessages = [
      { role: 'system', content: systemPrompt },
      ...history.map(m => ({ role: m.role, content: m.content })),
      { role: 'user', content: question }
    ];

    const stream = await groq.chat.completions.create({
      model: GROQ_MODEL,
      messages: llmMessages,
      stream: true
    });

    let fullAnswer = '';
    for await (const chunk of stream) {
      const token = chunk.choices[0]?.delta?.content || '';
      if (token) {
        fullAnswer += token;
        emit({ type: 'token', token });
      }
    }
    emit({ type: 'done' });
    res.end();

    await Message.create({ docId: doc._id, userId: req.user._id, role: 'user', content: question });
    await Message.create({
      docId: doc._id,
      userId: req.user._id,
      role: 'assistant',
      content: fullAnswer,
      sources: retrieval.allChunks.map(c => ({
        chunkId: c.chunkId,
        semanticScore: c.semanticScore,
        keywordScore: c.keywordScore,
        combinedScore: c.combinedScore,
        pageNumber: c.pageNumber,
        used: c.used
      })),
      retrievalMetrics: {
        totalRetrieved: retrieval.totalRetrieved,
        usedInPrompt: retrieval.usedInPrompt,
        latencyMs: retrieval.latencyMs
      }
    });
  } catch (err) {
    if (streaming) {
      console.error(`[error] SSE chat stream failed:`, err);
      try {
        res.write(`data: ${JSON.stringify({ type: 'error', message: err.message || 'Chat failed.' })}\n\n`);
        res.end();
      } catch { /* connection already gone */ }
      return;
    }
    next(err);
  }
};

export const getChatHistory = async (req, res, next) => {
  try {
    const messages = await Message.find(
      { docId: req.params.docId, userId: req.user._id },
      null,
      { sort: { createdAt: 1 } }
    );
    res.json({ success: true, data: messages });
  } catch (err) { next(err); }
};

export const clearHistory = async (req, res, next) => {
  try {
    await Message.deleteMany({ docId: req.params.docId, userId: req.user._id });
    res.json({ success: true, message: 'History cleared' });
  } catch (err) { next(err); }
};
