import express from 'express';
import passport from 'passport';
import { isAuthenticated } from '../middleware/auth.js';
const router = express.Router();

router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: process.env.CLIENT_URL }),
  (req, res) => res.redirect(`${process.env.CLIENT_URL}/dashboard`)
);
router.get('/me', isAuthenticated, (req, res) => {
  const { _id, email, displayName, avatar } = req.user;
  res.json({ success: true, data: { id: _id, email, displayName, avatar } });
});
router.post('/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    req.session.destroy(() => res.json({ success: true, message: 'Logged out' }));
  });
});
export default router;
