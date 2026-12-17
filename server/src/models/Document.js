import mongoose from 'mongoose';
// chunks stored here for BM25 (lunr); text NOT stored in MongoDB for messages
const documentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  originalName: { type: String, required: true },
  size: Number,
  pageCount: Number,
  uploadedAt: { type: Date, default: Date.now },
  pineconeNamespace: { type: String, required: true },
  chunks: [{ chunkId: String, text: String, pageNumber: Number }]  // kept for BM25 at query time
});
export default mongoose.model('Document', documentSchema);
