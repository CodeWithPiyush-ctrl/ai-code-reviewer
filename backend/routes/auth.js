const router = require('express').Router();
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';

// Guest login — generates a userId so reviews can be stored
router.post('/guest', (req, res) => {
  const userId = 'guest_' + Math.random().toString(36).slice(2, 10);
  const token = jwt.sign({ userId, role: 'guest' }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, userId });
});

// Verify token
router.get('/verify', (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    res.json({ valid: true, user: decoded });
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
});

// TODO: GitHub OAuth callback
// router.get('/github/callback', ...) — add with passport.js in Week 2

module.exports = router;
