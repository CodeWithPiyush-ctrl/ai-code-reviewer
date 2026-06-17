"""
ML Microservice — AST-based code complexity analysis
Runs on port 5001. Called by the Node.js backend before sending to Claude.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import ast
import re
import math

app = FastAPI(title="Code Complexity Analyser", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class CodeInput(BaseModel):
    code: str
    language: str = "python"


class ComplexityResult(BaseModel):
    cyclomatic_complexity: int
    cognitive_complexity: int
    lines_of_code: int
    comment_ratio: float
    duplicate_lines: int
    max_nesting_depth: int
    complexity_grade: str      # A / B / C / D / F
    vulnerability_patterns: list[str]
    recommendations: list[str]


# ─── Python AST analyser ───────────────────────────────────────────────────

class ComplexityVisitor(ast.NodeVisitor):
    def __init__(self):
        self.complexity = 1   # base
        self.cognitive  = 0
        self.depth      = 0
        self.max_depth  = 0

    def _enter(self):
        self.depth += 1
        self.max_depth = max(self.max_depth, self.depth)

    def _exit(self):
        self.depth -= 1

    def visit_If(self, node):
        self.complexity += 1
        self.cognitive  += 1 + self.depth
        self._enter(); self.generic_visit(node); self._exit()

    def visit_For(self, node):
        self.complexity += 1
        self.cognitive  += 1 + self.depth
        self._enter(); self.generic_visit(node); self._exit()

    def visit_While(self, node):
        self.complexity += 1
        self.cognitive  += 1 + self.depth
        self._enter(); self.generic_visit(node); self._exit()

    def visit_ExceptHandler(self, node):
        self.complexity += 1
        self.cognitive  += 1
        self.generic_visit(node)

    def visit_BoolOp(self, node):
        self.complexity += len(node.values) - 1
        self.generic_visit(node)

    def visit_comprehension(self, node):
        self.complexity += 1
        self.cognitive  += 1 + self.depth
        self.generic_visit(node)


def analyse_python(code: str) -> dict:
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        return {"error": f"Syntax error: {e}"}

    visitor = ComplexityVisitor()
    visitor.visit(tree)
    return {
        "cyclomatic_complexity": visitor.complexity,
        "cognitive_complexity":  visitor.cognitive,
        "max_nesting_depth":     visitor.max_depth,
    }


# ─── Generic (regex-based) analyser for non-Python ─────────────────────────

BRANCH_PATTERNS = {
    "javascript": [r'\bif\b', r'\belse if\b', r'\bfor\b', r'\bwhile\b', r'\bswitch\b', r'\bcase\b', r'\bcatch\b', r'\?\s*\w'],
    "typescript": [r'\bif\b', r'\belse if\b', r'\bfor\b', r'\bwhile\b', r'\bswitch\b', r'\bcase\b', r'\bcatch\b', r'\?\s*\w'],
    "java":       [r'\bif\b', r'\bfor\b', r'\bwhile\b', r'\bswitch\b', r'\bcase\b', r'\bcatch\b'],
    "go":         [r'\bif\b', r'\bfor\b', r'\bswitch\b', r'\bcase\b'],
    "default":    [r'\bif\b', r'\bfor\b', r'\bwhile\b', r'\bswitch\b', r'\bcatch\b'],
}

def analyse_generic(code: str, language: str) -> dict:
    patterns = BRANCH_PATTERNS.get(language, BRANCH_PATTERNS["default"])
    complexity = 1
    for p in patterns:
        complexity += len(re.findall(p, code))

    lines  = code.splitlines()
    depths = []
    depth  = 0
    for line in lines:
        depth += line.count('{') - line.count('}')
        depths.append(max(0, depth))

    return {
        "cyclomatic_complexity": complexity,
        "cognitive_complexity":  int(complexity * 1.3),
        "max_nesting_depth":     max(depths) if depths else 0,
    }


# ─── Vulnerability patterns ─────────────────────────────────────────────────

VULN_PATTERNS = [
    (r'(SELECT|INSERT|UPDATE|DELETE).+\+\s*\w',               "SQL Injection risk — string concatenation in query"),
    (r'eval\s*\(',                                            "Dangerous eval() usage"),
    (r'(password|secret|api_key|token)\s*=\s*["\'][^"\']{4,}', "Hardcoded credential detected"),
    (r'innerHTML\s*=',                                        "XSS risk — direct innerHTML assignment"),
    (r'exec\s*\(',                                            "Dangerous exec() — shell injection risk"),
    (r'pickle\.loads?\(',                                     "Insecure deserialization via pickle"),
    (r'Math\.random\(\)',                                     "Weak randomness — not cryptographically secure"),
    (r'md5\s*\(',                                             "Weak hash function MD5 — use SHA-256+"),
    (r'http://',                                              "Plaintext HTTP — use HTTPS"),
    (r'TODO|FIXME|HACK|XXX',                                  "Unresolved TODO/FIXME comment"),
]

def detect_vulnerabilities(code: str) -> list[str]:
    found = []
    for pattern, label in VULN_PATTERNS:
        if re.search(pattern, code, re.IGNORECASE):
            found.append(label)
    return found


# ─── Duplicate line detection ────────────────────────────────────────────────

def count_duplicates(code: str) -> int:
    lines = [l.strip() for l in code.splitlines() if len(l.strip()) > 10]
    seen, dupes = set(), 0
    for line in lines:
        if line in seen:
            dupes += 1
        seen.add(line)
    return dupes


# ─── Comment ratio ───────────────────────────────────────────────────────────

def comment_ratio(code: str, language: str) -> float:
    lines = code.splitlines()
    total = len(lines)
    if total == 0:
        return 0.0
    if language == "python":
        comment_lines = sum(1 for l in lines if l.strip().startswith('#'))
    else:
        comment_lines = sum(1 for l in lines if l.strip().startswith('//') or l.strip().startswith('*') or l.strip().startswith('/*'))
    return round(comment_lines / total, 2)


# ─── Grade ───────────────────────────────────────────────────────────────────

def grade(cyclomatic: int) -> str:
    if cyclomatic <= 5:  return "A"
    if cyclomatic <= 10: return "B"
    if cyclomatic <= 20: return "C"
    if cyclomatic <= 30: return "D"
    return "F"


# ─── Recommendations ─────────────────────────────────────────────────────────

def build_recommendations(result: dict) -> list[str]:
    recs = []
    cc = result.get("cyclomatic_complexity", 0)
    nd = result.get("max_nesting_depth", 0)
    cr = result.get("comment_ratio", 0)
    dl = result.get("duplicate_lines", 0)

    if cc > 10:
        recs.append(f"Cyclomatic complexity is {cc} — split into smaller functions (target ≤ 10).")
    if nd > 4:
        recs.append(f"Max nesting depth is {nd} — extract nested blocks into named functions.")
    if cr < 0.05:
        recs.append("Very few comments — add docstrings/JSDoc for complex functions.")
    if dl > 5:
        recs.append(f"{dl} duplicate lines detected — apply DRY principle and extract shared logic.")
    if not recs:
        recs.append("Code structure looks good! Focus on the AI-detected issues.")
    return recs


# ─── Endpoints ───────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "ml-complexity-analyser"}


@app.post("/analyse", response_model=ComplexityResult)
def analyse(input: CodeInput):
    code     = input.code
    language = input.language.lower()

    if language == "python":
        ast_result = analyse_python(code)
    else:
        ast_result = analyse_generic(code, language)

    if "error" in ast_result:
        raise HTTPException(status_code=400, detail=ast_result["error"])

    lines = code.splitlines()
    loc   = len([l for l in lines if l.strip()])

    result = {
        **ast_result,
        "lines_of_code":          loc,
        "comment_ratio":          comment_ratio(code, language),
        "duplicate_lines":        count_duplicates(code),
        "vulnerability_patterns": detect_vulnerabilities(code),
    }

    result["complexity_grade"]  = grade(result["cyclomatic_complexity"])
    result["recommendations"]   = build_recommendations(result)

    return result


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=5001)
