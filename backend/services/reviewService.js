const Anthropic = require('@anthropic-ai/sdk');
const { buildReviewPrompt } = require('../prompts/reviewPrompt');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const PASSES = [
  { id: 'security',    label: 'Security scan',       color: 'red'    },
  { id: 'quality',     label: 'Code quality',         color: 'amber'  },
  { id: 'performance', label: 'Performance analysis', color: 'blue'   },
  { id: 'fixes',       label: 'Fix generation',       color: 'green'  },
];

/**
 * Stream a multi-pass code review via socket events.
 * Each pass emits: pass_start, token (streamed text), pass_done, review_complete
 */
async function streamMultiPassReview(socket, { code, language, filename }) {
  const results = {};

  for (const pass of PASSES) {
    socket.emit('pass_start', { passId: pass.id, label: pass.label, color: pass.color });

    let fullText = '';
    try {
      const stream = await client.messages.stream({
        model: 'claude-sonnet-4-6',
        max_tokens: 1500,
        messages: [{ role: 'user', content: buildReviewPrompt(code, language, pass.id, filename) }],
      });

      for await (const chunk of stream) {
        if (chunk.type === 'content_block_delta' && chunk.delta?.type === 'text_delta') {
          fullText += chunk.delta.text;
          socket.emit('token', { passId: pass.id, text: chunk.delta.text });
        }
      }

      const parsed = parsePassResult(fullText, pass.id);
      results[pass.id] = parsed;
      socket.emit('pass_done', { passId: pass.id, result: parsed });

    } catch (err) {
      socket.emit('pass_error', { passId: pass.id, error: err.message });
    }
  }

  const summary = buildSummary(results);
  socket.emit('review_complete', { results, summary });
  return { results, summary };
}

/**
 * Single-pass review (REST endpoint fallback, no streaming)
 */
async function runSingleReview(code, language, filename) {
  const results = {};

  for (const pass of PASSES) {
    try {
      const msg = await client.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 1500,
        messages: [{ role: 'user', content: buildReviewPrompt(code, language, pass.id, filename) }],
      });
      const text = msg.content.map(b => b.text || '').join('');
      results[pass.id] = parsePassResult(text, pass.id);
    } catch (err) {
      results[pass.id] = { error: err.message, issues: [] };
    }
  }

  return { results, summary: buildSummary(results) };
}

function parsePassResult(text, passId) {
  try {
    const clean = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const json = JSON.parse(clean);
    return json;
  } catch {
    // Fallback: extract what we can from raw text
    return { raw: text, issues: [], passId };
  }
}

function buildSummary(results) {
  let totalIssues = 0, critical = 0, warnings = 0, suggestions = 0;

  for (const pass of Object.values(results)) {
    const issues = pass.issues || [];
    totalIssues += issues.length;
    issues.forEach(i => {
      if (i.severity === 'critical') critical++;
      else if (i.severity === 'warning') warnings++;
      else suggestions++;
    });
  }

  const score = Math.max(0, 100 - critical * 20 - warnings * 5 - suggestions * 2);
  return { totalIssues, critical, warnings, suggestions, score };
}

module.exports = { streamMultiPassReview, runSingleReview };
