import mongoose from 'mongoose';
const chunkScoreSchema = new mongoose.Schema({
  chunkId: String,
  semanticScore: Number,
  keywordScore: Number,
  combinedScore: Number,
  pageNumber: Number,
  used: Boolean,
  docName: String
}, { _id: false });
const messageSchema = new mongoose.Schema({
  docId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', default: null },
  multiDocIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  sources: [chunkScoreSchema],
  retrievalMetrics: {
    totalRetrieved: Number,
    usedInPrompt: Number,
    latencyMs: Number,
    isMultiDoc: { type: Boolean, default: false }
  },
  createdAt: { type: Date, default: Date.now }
});
export default mongoose.model('Message', messageSchema);
