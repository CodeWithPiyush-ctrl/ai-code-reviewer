# AI Code Reviewer

An AI-powered multi-pass code review assistant built with React, Node.js, Python FastAPI, and Claude AI.

## Features

- **4-pass AI analysis** — Security, Code Quality, Performance, and Auto-fix generation
- **Real-time streaming** — Results stream token-by-token via Socket.io
- **ML complexity scoring** — Python microservice uses AST parsing to compute cyclomatic complexity, nesting depth, duplicate detection, and vulnerability pattern matching before the AI pass
- **Language auto-detection** — Supports 15+ languages (JS, TS, Python, Java, Go, Rust, C++, etc.)
- **Monaco editor** — The same editor that powers VS Code
- **Review history** — MongoDB stores all reviews per user
- **Analytics dashboard** — Score trends, issue breakdown by category, language stats
- **Docker ready** — One command to run the full stack

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Monaco Editor, Socket.io client, Tailwind CSS |
| Backend | Node.js, Express, Socket.io, JWT auth |
| AI | Anthropic Claude API (streaming) |
| ML service | Python FastAPI, AST parsing, regex vulnerability detection |
| Database | MongoDB (review history), Redis (rate limiting + caching) |
| DevOps | Docker, Docker Compose, Nginx |

## Project Structure

```
ai-code-reviewer/
├── backend/
│   ├── server.js                    # Express + Socket.io server
│   ├── routes/
│   │   ├── review.js                # REST review endpoint
│   │   ├── history.js               # Review history + stats
│   │   └── auth.js                  # JWT auth
│   ├── services/
│   │   ├── reviewService.js         # Multi-pass Claude AI analysis
│   │   ├── socketReviewService.js   # Real-time streaming handler
│   │   ├── mlService.js             # Python ML microservice client
│   │   └── languageDetector.js      # Auto language detection
│   ├── prompts/
│   │   └── reviewPrompt.js          # Prompt engineering (4 passes)
│   ├── models/
│   │   └── Review.js                # MongoDB schema
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── App.jsx                  # Main app (editor + results + dashboard)
│   │   └── App.css                  # Dark theme styles
│   ├── public/index.html
│   ├── Dockerfile
│   └── nginx.conf
├── ml-service/
│   ├── main.py                      # FastAPI complexity analyser
│   ├── requirements.txt
│   └── Dockerfile
└── docker-compose.yml
```

## Quick Start

### Option 1 — Docker (recommended)

```bash
# 1. Clone and enter the project
git clone <your-repo-url>
cd ai-code-reviewer

# 2. Set your API key
cp backend/.env.example backend/.env
# Edit backend/.env and add your ANTHROPIC_API_KEY

# 3. Start everything
docker-compose up --build

# App runs at http://localhost:3000
```

### Option 2 — Manual (development)

**Backend:**
```bash
cd backend
npm install
cp .env.example .env   # Add ANTHROPIC_API_KEY
npm run dev            # Runs on port 4000
```

**ML service:**
```bash
cd ml-service
pip install -r requirements.txt
python main.py         # Runs on port 5001
```

**Frontend:**
```bash
cd frontend
npm install
npm start              # Runs on port 3000
```

## How It Works

1. User pastes or types code in the Monaco editor
2. Clicks "Run review" — emits `start_review` via Socket.io
3. Backend immediately calls Python ML service → returns complexity score + vulnerability patterns
4. Then runs 4 sequential AI passes (each streamed token-by-token):
   - **Pass 1 — Security:** SQL injection, XSS, hardcoded secrets, path traversal
   - **Pass 2 — Quality:** Complexity, naming, duplication, dead code, error handling
   - **Pass 3 — Performance:** N+1 queries, memory leaks, inefficient algorithms
   - **Pass 4 — Fixes:** Concrete before/after code diffs for the top issues
5. Each pass emits `pass_done` with structured JSON parsed from Claude's response
6. Final `review_complete` event sends the overall score and summary
7. Review saved to MongoDB for history/analytics

## API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | GET | Health check |
| `/api/review` | POST | Single review (no streaming) |
| `/api/review/detect-language` | POST | Auto-detect language |
| `/api/history` | GET | User review history |
| `/api/history/stats` | GET | Analytics stats |
| `/api/auth/guest` | POST | Get guest JWT token |

**Socket events emitted by server:**

| Event | Payload |
|---|---|
| `review_started` | `{ message, totalPasses }` |
| `complexity_result` | ML metrics object |
| `pass_start` | `{ passId, label, color }` |
| `token` | `{ passId, text }` |
| `pass_done` | `{ passId, result }` |
| `review_complete` | `{ results, summary }` |

## Week 2 Enhancements (Roadmap)

- [ ] GitHub OAuth login
- [ ] GitHub repo integration — review files directly from a repo URL
- [ ] tree-sitter for deeper multi-language AST analysis
- [ ] Fix acceptance tracking (did the user apply the fix?)
- [ ] Team workspace — share reviews with teammates
- [ ] VS Code extension

## Interview Talking Points

> "I built an AI code review tool that runs a 4-pass analysis pipeline — security, quality, performance, and automated fix generation — using Claude's streaming API over Socket.io for real-time feedback. The system also includes a Python FastAPI microservice that performs AST-based cyclomatic complexity scoring and vulnerability pattern detection before the AI pass, so we combine deterministic static analysis with LLM reasoning. The full stack is containerised with Docker Compose, with MongoDB for persistence and a React + Monaco editor frontend."

**Key concepts you can discuss:**
- Prompt engineering for structured JSON output across 4 distinct analysis personas
- Streaming architecture with Socket.io for real-time UX
- Microservices: Node.js backend + Python ML service communicating over HTTP
- AST parsing and cyclomatic complexity theory
- JWT authentication and rate limiting
- Docker multi-stage builds and Nginx reverse proxy

## Environment Variables

```env
ANTHROPIC_API_KEY=your_key_here       # Required
MONGODB_URI=mongodb://...             # Optional (app works without it)
JWT_SECRET=random_secret              # For auth tokens
FRONTEND_URL=http://localhost:3000    # CORS origin
PORT=4000                             # Backend port
ML_SERVICE_URL=http://localhost:5001  # Python service URL
```
