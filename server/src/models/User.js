import mongoose from 'mongoose';
const userSchema = new mongoose.Schema({
  googleId: { type: String, required: true, unique: true },
  email: { type: String, required: true },
  displayName: String,
  avatar: String,
  createdAt: { type: Date, default: Date.now }
});
export default mongoose.model('User', userSchema);
