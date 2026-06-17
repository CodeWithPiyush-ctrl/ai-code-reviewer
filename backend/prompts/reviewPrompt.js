const PASS_INSTRUCTIONS = {
  security: `You are a security-focused code reviewer. Analyse the code for:
- SQL/NoSQL injection vulnerabilities
- XSS (cross-site scripting) risks
- Hardcoded secrets, API keys, passwords
- Insecure deserialization
- Path traversal vulnerabilities
- Missing input validation/sanitization
- Improper authentication or authorization
- Use of deprecated or unsafe functions`,

  quality: `You are a code quality expert. Analyse the code for:
- High cyclomatic complexity (deeply nested logic)
- Poor naming (single-letter vars, misleading names)
- Code duplication / DRY violations
- Long functions that should be split
- Missing error handling
- Dead/unreachable code
- Magic numbers and hardcoded values
- Missing or unclear comments on complex logic`,

  performance: `You are a performance optimization expert. Analyse the code for:
- N+1 query problems in loops
- Inefficient algorithms (O(n²) where O(n log n) is possible)
- Memory leaks (unclosed resources, event listener buildup)
- Unnecessary re-renders (React-specific if applicable)
- Missing caching opportunities
- Synchronous blocking calls that should be async
- Large payload sizes or missing pagination`,

  fixes: `You are a senior engineer providing actionable fix suggestions. 
Based on common issues in this type of code:
- Provide concrete corrected code snippets (not just descriptions)
- Show the before/after diff for each fix
- Explain WHY each fix is better
- Prioritize the top 3 most impactful fixes`,
};

function buildReviewPrompt(code, language, passId, filename) {
  return `${PASS_INSTRUCTIONS[passId]}

**File:** ${filename || 'untitled'}
**Language:** ${language || 'auto-detected'}

**Code to review:**
\`\`\`${language || ''}
${code}
\`\`\`

Respond ONLY with a valid JSON object (no markdown, no explanation outside JSON):

${passId !== 'fixes' ? `{
  "issues": [
    {
      "id": "unique-id",
      "severity": "critical" | "warning" | "suggestion",
      "title": "Short issue title",
      "description": "Clear explanation of the problem",
      "line": <line number or null>,
      "code_snippet": "the problematic code",
      "category": "${passId}"
    }
  ],
  "summary": "1-2 sentence overall assessment for this pass"
}` : `{
  "fixes": [
    {
      "id": "fix-1",
      "title": "Fix title",
      "priority": "high" | "medium" | "low",
      "before": "original code snippet",
      "after": "corrected code snippet",
      "explanation": "Why this fix matters"
    }
  ],
  "overall_recommendation": "Overall advice for improving this codebase"
}`}`;
}

module.exports = { buildReviewPrompt };
