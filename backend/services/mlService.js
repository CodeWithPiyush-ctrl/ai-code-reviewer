const axios = require('axios');

const ML_URL = process.env.ML_SERVICE_URL || 'http://localhost:5001';

/**
 * Calls the Python ML microservice to get AST-based complexity metrics.
 * Falls back gracefully if the service is unavailable.
 */
async function getComplexityMetrics(code, language) {
  try {
    const { data } = await axios.post(`${ML_URL}/analyse`, { code, language }, { timeout: 5000 });
    return data;
  } catch (err) {
    console.warn('ML service unavailable, skipping complexity analysis:', err.message);
    return null;
  }
}

module.exports = { getComplexityMetrics };
