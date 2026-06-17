const router = require('express').Router();
const Review = require('../models/Review');

// GET /api/history?userId=xxx&page=1&limit=10
router.get('/', async (req, res) => {
  try {
    const { userId = 'anonymous', page = 1, limit = 10 } = req.query;
    const reviews = await Review.find({ userId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));
    const total = await Review.countDocuments({ userId });
    res.json({ reviews, total, page: Number(page) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/history/stats?userId=xxx
router.get('/stats', async (req, res) => {
  try {
    const { userId = 'anonymous' } = req.query;
    const reviews = await Review.find({ userId }).select('summary language createdAt');

    const stats = {
      totalReviews: reviews.length,
      avgScore: reviews.length
        ? Math.round(reviews.reduce((s, r) => s + (r.summary?.score || 0), 0) / reviews.length)
        : 0,
      languageBreakdown: {},
      issuesTrend: reviews.slice(-10).map(r => ({
        date: r.createdAt, issues: r.summary?.totalIssues || 0, score: r.summary?.score || 0,
      })),
    };

    reviews.forEach(r => {
      const lang = r.language || 'unknown';
      stats.languageBreakdown[lang] = (stats.languageBreakdown[lang] || 0) + 1;
    });

    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
