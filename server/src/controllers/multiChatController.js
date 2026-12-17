import Document from '../models/Document.js';
import Message from '../models/Message.js';
import { embedText } from '../services/embeddingService.js';
import { queryVectors, fetchVectorsByIds } from '../services/pineconeService.js';
import { searchBM25 } from '../services/bm25Service.js';
import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

const rrfScore = (rank, k = 60) => 1 / (k + rank);

export const sendMultiMessage = async (req, res, next) => {
  let streaming = false;
  try {
    const { question } = req.query;
    if (!question || !question.trim()) {
      return res.status(400).json({ success: false, message: 'A question is required.' });
    }

    // Normalize docIds — Express query parser strips [] suffix:
    // ?docIds[]=a&docIds[]=b becomes req.query.docIds = ['a','b']
    let docIds = req.query.docIds || req.query['docIds[]'];
    if (!docIds) docIds = [];
    if (!Array.isArray(docIds)) docIds = [docIds];

    if (docIds.length < 2 || docIds.length > 10) {
      return res.status(400).json({ success: false, message: 'Between 2 and 10 document IDs are required.' });
    }

    // Fetch and verify all documents belong to this user
    const docs = await Document.find({ _id: { $in: docIds }, userId: req.user._id });
    if (docs.length !== docIds.length) {
      return res.status(404).json({ success: false, message: 'One or more documents not found.' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    streaming = true;

    const emit = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

    const start = Date.now();

    // Embed question once
    const questionEmbedding = await embedText(question);

    // Query each doc's Pinecone namespace in parallel (top 10 per doc)
    const semanticResultsPerDoc = await Promise.all(
      docs.map(doc => queryVectors(doc.pineconeNamespace, questionEmbedding, 10))
    );

    // Attach docId and originalName to each semantic match
    const allSemanticMatches = [];
    semanticResultsPerDoc.forEach((matches, idx) => {
      matches.forEach(m => {
        allSemanticMatches.push({
          ...m,
          docId: docs[idx]._id,
          docName: docs[idx].originalName
        });
      });
    });

    // Run BM25 against each doc's chunks separately, with doc labels
    const allKeywordMatches = [];
    docs.forEach(doc => {
      const results = searchBM25(doc.chunks, question, 10);
      results.forEach(r => {
        allKeywordMatches.push({
          ...r,
          docId: doc._id,
          docName: doc.originalName
        });
      });
    });

    // Build RRF fusion pool
    const scoreMap = new Map();

    allSemanticMatches.forEach((m, rank) => {
      scoreMap.set(m.id, {
        chunkId: m.id,
        pageNumber: m.metadata?.pageNumber ?? 0,
        semanticScore: m.score,
        semanticRRF: rrfScore(rank),
        keywordScore: 0,
        keywordRRF: 0,
        docId: m.docId,
        docName: m.docName
      });
    });

    allKeywordMatches.forEach((m, rank) => {
      if (scoreMap.has(m.chunkId)) {
        const e = scoreMap.get(m.chunkId);
        e.keywordScore = m.score;
        e.keywordRRF = rrfScore(rank);
      } else {
        scoreMap.set(m.chunkId, {
          chunkId: m.chunkId,
          pageNumber: m.pageNumber,
          semanticScore: 0,
          semanticRRF: 0,
          keywordScore: m.score,
          keywordRRF: rrfScore(rank),
          docId: m.docId,
          docName: m.docName
        });
      }
    });

    const sorted = Array.from(scoreMap.values())
      .map(e => ({ ...e, combinedScore: 0.7 * e.semanticRRF + 0.3 * e.keywordRRF }))
      .sort((a, b) => b.combinedScore - a.combinedScore);

    const maxC = sorted[0]?.combinedScore || 1;
    const normalised = sorted.map(e => ({ ...e, combinedScore: e.combinedScore / maxC }));

    const promptEntries = normalised.slice(0, 5);
    const discardedEntries = normalised.slice(5);

    // Fetch prompt chunk texts per namespace
    const namespaceToEntries = new Map();
    promptEntries.forEach(e => {
      const ns = docs.find(d => String(d._id) === String(e.docId))?.pineconeNamespace;
      if (!ns) return;
      if (!namespaceToEntries.has(ns)) namespaceToEntries.set(ns, []);
      namespaceToEntries.get(ns).push(e);
    });

    const promptChunkTexts = {};
    await Promise.all(
      Array.from(namespaceToEntries.entries()).map(async ([ns, entries]) => {
        try {
          const records = await fetchVectorsByIds(ns, entries.map(e => e.chunkId));
          Object.values(records).forEach(r => { promptChunkTexts[r.id] = r.metadata?.text ?? ''; });
        } catch (err) {
          console.error('[multiChatController] fetchVectorsByIds failed for namespace', ns, err);
        }
      })
    );

    const allChunks = [
      ...promptEntries.map(e => ({ chunkId: e.chunkId, semanticScore: e.semanticScore, keywordScore: e.keywordScore, combinedScore: e.combinedScore, pageNumber: e.pageNumber, used: true, docId: e.docId, docName: e.docName })),
      ...discardedEntries.map(e => ({ chunkId: e.chunkId, semanticScore: e.semanticScore, keywordScore: e.keywordScore, combinedScore: e.combinedScore, pageNumber: e.pageNumber, used: false, docId: e.docId, docName: e.docName }))
    ];

    const promptChunks = promptEntries.map(e => ({
      chunkId: e.chunkId,
      semanticScore: e.semanticScore,
      keywordScore: e.keywordScore,
      combinedScore: e.combinedScore,
      pageNumber: e.pageNumber,
      used: true,
      docId: e.docId,
      docName: e.docName,
      text: promptChunkTexts[e.chunkId] ?? ''
    }));

    const latencyMs = Date.now() - start;
    const totalRetrieved = allChunks.length;
    const usedInPrompt = promptChunks.length;

    emit({
      type: 'metrics',
      retrieval: {
        allChunks,
        totalRetrieved,
        usedInPrompt,
        latencyMs,
        isMultiDoc: true
      }
    });

    // Fetch last 6 messages from multi history for context
    const sortedDocIds = docIds.slice().sort();
    const history = await Message.find(
      { multiDocIds: { $all: sortedDocIds, $size: sortedDocIds.length }, userId: req.user._id },
      null,
      { sort: { createdAt: -1 }, limit: 6 }
    ).then(msgs => msgs.reverse());

    const contextText = promptChunks
      .map((c, i) => `[Chunk ${i + 1} | Doc: ${c.docName} | Page ${c.pageNumber}]\n${c.text}`)
      .join('\n\n---\n\n');

    const systemPrompt = `You are a helpful assistant that answers questions about multiple documents. Use only the provided context. Label answers by source document when relevant. If the answer is not in the context, say so clearly. Format answers in clean Markdown only — never use raw HTML tags like <br>, <b>, or <div>. Use bullet points for lists, tables for comparisons, and blank lines to separate sections.\n\nContext:\n${contextText}`;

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

    const multiDocObjectIds = docs.map(d => d._id);
    await Message.create({ docId: null, multiDocIds: multiDocObjectIds, userId: req.user._id, role: 'user', content: question });
    await Message.create({
      docId: null,
      multiDocIds: multiDocObjectIds,
      userId: req.user._id,
      role: 'assistant',
      content: fullAnswer,
      sources: allChunks,
      retrievalMetrics: { totalRetrieved, usedInPrompt, latencyMs, isMultiDoc: true }
    });
  } catch (err) {
    if (streaming) {
      console.error('[error] SSE multi-chat stream failed:', err);
      try {
        res.write(`data: ${JSON.stringify({ type: 'error', message: err.message || 'Chat failed.' })}\n\n`);
        res.end();
      } catch { /* connection already gone */ }
      return;
    }
    next(err);
  }
};

export const getMultiChatHistory = async (req, res, next) => {
  try {
    let docIds = req.query.docIds || req.query['docIds[]'];
    if (!docIds) docIds = [];
    if (!Array.isArray(docIds)) docIds = [docIds];
    const sortedDocIds = docIds.slice().sort();

    const messages = await Message.find(
      { multiDocIds: { $all: sortedDocIds, $size: sortedDocIds.length }, userId: req.user._id },
      null,
      { sort: { createdAt: 1 } }
    );
    res.json({ success: true, data: messages });
  } catch (err) { next(err); }
};

export const clearMultiHistory = async (req, res, next) => {
  try {
    let docIds = req.query.docIds || req.query['docIds[]'];
    if (!docIds) docIds = [];
    if (!Array.isArray(docIds)) docIds = [docIds];
    const sortedDocIds = docIds.slice().sort();

    await Message.deleteMany(
      { multiDocIds: { $all: sortedDocIds, $size: sortedDocIds.length }, userId: req.user._id }
    );
    res.json({ success: true, message: 'Multi-doc history cleared' });
  } catch (err) { next(err); }
};
