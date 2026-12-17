import 'dotenv/config';
import mongoose from 'mongoose';
await mongoose.connect(process.env.MONGODB_URI);
const Document = (await import('../src/models/Document.js')).default;
const docs = await Document.find({}, '_id originalName pineconeNamespace userId uploadedAt').lean();
docs.forEach(d => console.log(d._id.toString(), '|', d.originalName, '|', d.pineconeNamespace));
await mongoose.disconnect();
