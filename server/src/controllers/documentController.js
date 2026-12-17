// Import the inner module directly: pdf-parse's index.js runs debug-only code
// that reads a test PDF from disk when module.parent is undefined (ESM/Docker),
// which throws ENOENT at request time.
import pdf from 'pdf-parse/lib/pdf-parse.js';
import Document from '../models/Document.js';
import Message from '../models/Message.js';
import { chunkText } from '../services/chunkingService.js';
import { embedChunks } from '../services/embeddingService.js';
import { upsertVectors, deleteNamespace } from '../services/pineconeService.js';

export const uploadDocument = async (req, res, next) => {
  try {
    const data = await pdf(req.file.buffer);
    const rawText = (data.text || '').trim();
    if (!rawText) {
      return res.status(400).json({
        success: false,
        message: 'No extractable text found in this PDF. Scanned/image-only PDFs are not supported — try a text-based PDF.'
      });
    }
    const rawChunks = chunkText(data.text);
    const embeddedChunks = await embedChunks(rawChunks);
    const namespace = `${req.user._id}-${Date.now()}`;
    await upsertVectors(namespace, embeddedChunks);
    const document = await Document.create({
      userId: req.user._id,
      originalName: req.file.originalname,
      size: req.file.size,
      pageCount: data.numpages,
      pineconeNamespace: namespace,
      chunks: rawChunks.map(c => ({ chunkId: c.chunkId, text: c.text, pageNumber: c.pageNumber }))
    });
    res.json({ success: true, data: document });
  } catch (err) { next(err); }
};

export const listDocuments = async (req, res, next) => {
  try {
    const documents = await Document.find({ userId: req.user._id }, '-chunks').sort({ uploadedAt: -1 });
    res.json({ success: true, data: documents });
  } catch (err) { next(err); }
};

export const deleteDocument = async (req, res, next) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, userId: req.user._id });
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found' });
    await deleteNamespace(doc.pineconeNamespace);
    await Message.deleteMany({ docId: doc._id, userId: req.user._id });
    await Document.deleteOne({ _id: doc._id });
    res.json({ success: true, message: 'Deleted' });
  } catch (err) { next(err); }
};
