import express from 'express';
import { isAuthenticated } from '../middleware/auth.js';
import { sendMultiMessage, getMultiChatHistory, clearMultiHistory } from '../controllers/multiChatController.js';
const router = express.Router();
router.use(isAuthenticated);
router.get('/message', sendMultiMessage);
router.get('/history', getMultiChatHistory);
router.delete('/history', clearMultiHistory);
export default router;
