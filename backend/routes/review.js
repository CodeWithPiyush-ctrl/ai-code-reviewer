const router = require('express').Router();
const { runSingleReview } = require('../services/reviewService');
const { detectLanguage } = require('../services/languageDetector');

// POST /api/review — non-streaming fallback
router.post('/', async (req, res) => {
  const { code, language, filename } = req.body;

  if (!code || code.trim().length < 10) {
    return res.status(400).json({ error: 'Provide at least 10 characters of code.' });
  }

  try {
    const detectedLang = language || detectLanguage(code, filename);
    const { results, summary } = await runSingleReview(code, detectedLang, filename);
    res.json({ results, summary, language: detectedLang });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/review/detect-language
router.post('/detect-language', (req, res) => {
  const { code, filename } = req.body;
  const language = detectLanguage(code, filename);
  res.json({ language });
});

module.exports = router;
