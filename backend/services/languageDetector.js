const EXT_MAP = {
  js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
  py: 'python', java: 'java', cpp: 'cpp', c: 'c', cs: 'csharp',
  go: 'go', rs: 'rust', rb: 'ruby', php: 'php', swift: 'swift',
  kt: 'kotlin', html: 'html', css: 'css', sql: 'sql', sh: 'bash',
};

const CODE_PATTERNS = [
  { lang: 'python',     pattern: /^\s*(def |import |from .+ import|class .+:|\s*print\()/m },
  { lang: 'javascript', pattern: /^\s*(const |let |var |function |=>.+{|require\(|module\.exports)/m },
  { lang: 'typescript', pattern: /:\s*(string|number|boolean|void|any)\b|interface |type \w+ =/ },
  { lang: 'java',       pattern: /public\s+(class|static|void)|System\.out\.|import java\./m },
  { lang: 'go',         pattern: /^package \w+|func \w+\(|:=|fmt\.Print/m },
  { lang: 'rust',       pattern: /fn \w+\(|let mut |use std::|println!/m },
  { lang: 'cpp',        pattern: /#include\s*<|std::|cout\s*<<|int main\(/m },
  { lang: 'sql',        pattern: /^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER)\s/im },
  { lang: 'php',        pattern: /<\?php|\$[a-z_]\w*\s*=/m },
];

function detectLanguage(code = '', filename = '') {
  if (filename) {
    const ext = filename.split('.').pop().toLowerCase();
    if (EXT_MAP[ext]) return EXT_MAP[ext];
  }

  for (const { lang, pattern } of CODE_PATTERNS) {
    if (pattern.test(code)) return lang;
  }

  return 'plaintext';
}

module.exports = { detectLanguage };
