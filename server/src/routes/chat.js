import express from 'express';
import { isAuthenticated } from '../middleware/auth.js';
import { sendMessage, getChatHistory, clearHistory } from '../controllers/chatController.js';
const router = express.Router();
router.use(isAuthenticated);
router.get('/:docId/message', sendMessage);
router.get('/:docId/history', getChatHistory);
router.delete('/:docId/history', clearHistory);
export default router;
