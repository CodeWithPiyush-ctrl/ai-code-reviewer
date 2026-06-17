const { streamMultiPassReview } = require('./reviewService');
const { getComplexityMetrics } = require('./mlService');
const Review = require('../models/Review');

async function handleSocketReview(socket, data) {
  const { code, language, filename, userId } = data;

  if (!code || code.trim().length < 10) {
    return socket.emit('error', { message: 'Please provide valid code to review.' });
  }
  if (code.length > 50000) {
    return socket.emit('error', { message: 'Code too large. Max 50,000 characters.' });
  }

  socket.emit('review_started', { message: 'Starting multi-pass analysis...', totalPasses: 4 });

  // Run ML complexity analysis first (fast, local)
  const complexity = await getComplexityMetrics(code, language);
  if (complexity) {
    socket.emit('complexity_result', complexity);
  }

  try {
    const { results, summary } = await streamMultiPassReview(socket, { code, language, filename });

    // Persist to MongoDB if available
    try {
      await Review.create({ userId, code, language, filename, results, summary, createdAt: new Date() });
    } catch (dbErr) {
      // DB optional — don't fail the review
    }

  } catch (err) {
    socket.emit('review_error', { message: 'Review failed: ' + err.message });
  }
}

module.exports = { handleSocketReview };
