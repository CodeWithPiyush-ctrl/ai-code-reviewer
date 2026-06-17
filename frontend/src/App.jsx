import { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { io } from 'socket.io-client';
import './App.css';

const SOCKET_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:4000';

const LANGUAGES = [
  'javascript','typescript','python','java','go','rust','cpp','c','csharp',
  'php','ruby','swift','kotlin','sql','bash','html','css',
];

const SAMPLE_CODE = `// Paste your code here or try this vulnerable sample
const express = require('express');
const app = express();
const db = require('./db');

app.get('/user', async (req, res) => {
  const userId = req.query.id;
  // Direct string interpolation — SQL injection risk!
  const user = await db.query('SELECT * FROM users WHERE id = ' + userId);
  
  // Hardcoded secret
  const API_KEY = "sk-prod-abc123secretkey456";
  
  // No error handling
  res.json(user);
});

// Deeply nested callback hell
function processData(data) {
  for (let i = 0; i < data.length; i++) {
    for (let j = 0; j < data[i].items.length; j++) {
      for (let k = 0; k < data[i].items[j].tags.length; k++) {
        console.log(data[i].items[j].tags[k]);
      }
    }
  }
}

app.listen(3000);`;

const SEVERITY_CONFIG = {
  critical:   { bg: '#FCEBEB', border: '#F09595', text: '#A32D2D', dot: '#E24B4A' },
  warning:    { bg: '#FAEEDA', border: '#FAC775', text: '#633806', dot: '#EF9F27' },
  suggestion: { bg: '#EAF3DE', border: '#C0DD97', text: '#27500A', dot: '#639922' },
};

const PASS_CONFIG = {
  security:    { icon: '🔒', label: 'Security',    color: '#E24B4A' },
  quality:     { icon: '✦',  label: 'Quality',     color: '#EF9F27' },
  performance: { icon: '⚡', label: 'Performance', color: '#378ADD' },
  fixes:       { icon: '🔧', label: 'Fixes',       color: '#639922' },
};

export default function App() {
  const [code, setCode]           = useState(SAMPLE_CODE);
  const [language, setLanguage]   = useState('javascript');
  const [filename, setFilename]   = useState('app.js');
  const [reviewing, setReviewing] = useState(false);
  const [passes, setPasses]       = useState({});
  const [activePasses, setActivePasses] = useState([]);
  const [summary, setSummary]     = useState(null);
  const [activeTab, setActiveTab] = useState('editor');
  const socketRef = useRef(null);

  useEffect(() => {
    socketRef.current = io(SOCKET_URL, { transports: ['websocket'] });
    const s = socketRef.current;

    s.on('pass_start', ({ passId, label }) => {
      setActivePasses(p => [...p, passId]);
      setPasses(prev => ({ ...prev, [passId]: { status: 'streaming', label, tokens: '' } }));
    });
    s.on('token', ({ passId, text }) => {
      setPasses(prev => ({
        ...prev,
        [passId]: { ...prev[passId], tokens: (prev[passId]?.tokens || '') + text }
      }));
    });
    s.on('pass_done', ({ passId, result }) => {
      setPasses(prev => ({ ...prev, [passId]: { ...prev[passId], status: 'done', result } }));
    });
    s.on('review_complete', ({ summary: s }) => {
      setSummary(s);
      setReviewing(false);
      setActiveTab('results');
    });
    s.on('review_error', ({ message }) => {
      alert('Review failed: ' + message);
      setReviewing(false);
    });

    return () => s.disconnect();
  }, []);

  function startReview() {
    if (!code.trim() || reviewing) return;
    setPasses({});
    setActivePasses([]);
    setSummary(null);
    setReviewing(true);
    setActiveTab('results');
    socketRef.current.emit('start_review', { code, language, filename });
  }

  const totalIssues = Object.values(passes)
    .flatMap(p => p.result?.issues || []);

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <span className="logo">◈</span>
          <span className="logo-text">AI Code Reviewer</span>
        </div>
        <div className="header-right">
          <input
            className="filename-input"
            value={filename}
            onChange={e => setFilename(e.target.value)}
            placeholder="filename.js"
          />
          <select className="lang-select" value={language} onChange={e => setLanguage(e.target.value)}>
            {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
          <button className="review-btn" onClick={startReview} disabled={reviewing}>
            {reviewing ? <span className="spinner" /> : '▶'}
            {reviewing ? 'Analysing...' : 'Run review'}
          </button>
        </div>
      </header>

      <div className="tabs">
        {['editor','results','dashboard'].map(t => (
          <button key={t} className={`tab ${activeTab === t ? 'active' : ''}`} onClick={() => setActiveTab(t)}>
            {t === 'editor' ? '⌨ Editor' : t === 'results' ? `◈ Results ${totalIssues.length ? `(${totalIssues.length})` : ''}` : '◎ Dashboard'}
          </button>
        ))}
      </div>

      <div className="content">
        {activeTab === 'editor' && (
          <div className="editor-wrap">
            <Editor
              height="100%"
              language={language}
              value={code}
              onChange={v => setCode(v || '')}
              theme="vs-dark"
              options={{ fontSize: 14, minimap: { enabled: false }, lineNumbers: 'on', wordWrap: 'on', scrollBeyondLastLine: false }}
            />
          </div>
        )}

        {activeTab === 'results' && (
          <div className="results-panel">
            {summary && <ScoreCard summary={summary} />}
            {['security','quality','performance','fixes'].map(passId => (
              passes[passId] && <PassCard key={passId} passId={passId} pass={passes[passId]} />
            ))}
            {!reviewing && Object.keys(passes).length === 0 && (
              <div className="empty-state">
                <p>No review yet. Click <strong>Run review</strong> to start the multi-pass analysis.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'dashboard' && <Dashboard passes={passes} summary={summary} />}
      </div>
    </div>
  );
}

function ScoreCard({ summary }) {
  const color = summary.score >= 80 ? '#639922' : summary.score >= 60 ? '#EF9F27' : '#E24B4A';
  return (
    <div className="score-card">
      <div className="score-circle" style={{ borderColor: color, color }}>
        <span className="score-num">{summary.score}</span>
        <span className="score-label">/ 100</span>
      </div>
      <div className="score-stats">
        <StatPill count={summary.critical} label="Critical" color="#E24B4A" bg="#FCEBEB" />
        <StatPill count={summary.warnings} label="Warnings" color="#633806" bg="#FAEEDA" />
        <StatPill count={summary.suggestions} label="Suggestions" color="#27500A" bg="#EAF3DE" />
      </div>
    </div>
  );
}

function StatPill({ count, label, color, bg }) {
  return (
    <div className="stat-pill" style={{ background: bg }}>
      <span className="stat-count" style={{ color }}>{count}</span>
      <span className="stat-label" style={{ color }}>{label}</span>
    </div>
  );
}

function PassCard({ passId, pass }) {
  const cfg = PASS_CONFIG[passId];
  const issues = pass.result?.issues || [];
  const fixes = pass.result?.fixes || [];

  return (
    <div className="pass-card">
      <div className="pass-header">
        <span className="pass-icon">{cfg.icon}</span>
        <span className="pass-label">{cfg.label}</span>
        <span className={`pass-badge ${pass.status}`}>
          {pass.status === 'streaming' ? 'Analysing...' : `${issues.length || fixes.length} found`}
        </span>
      </div>
      {pass.result?.summary && (
        <p className="pass-summary">{pass.result.summary}</p>
      )}
      {issues.map(issue => <IssueRow key={issue.id} issue={issue} />)}
      {fixes.map(fix => <FixRow key={fix.id} fix={fix} />)}
      {pass.result?.overall_recommendation && (
        <div className="recommendation">{pass.result.overall_recommendation}</div>
      )}
      {pass.status === 'streaming' && <div className="streaming-bar" style={{ borderColor: cfg.color }} />}
    </div>
  );
}

function IssueRow({ issue }) {
  const cfg = SEVERITY_CONFIG[issue.severity] || SEVERITY_CONFIG.suggestion;
  return (
    <div className="issue-row" style={{ background: cfg.bg, borderColor: cfg.border }}>
      <div className="issue-header">
        <span className="issue-dot" style={{ background: cfg.dot }} />
        <span className="issue-title" style={{ color: cfg.text }}>{issue.title}</span>
        {issue.line && <span className="issue-line">line {issue.line}</span>}
      </div>
      <p className="issue-desc">{issue.description}</p>
      {issue.code_snippet && (
        <pre className="code-snippet">{issue.code_snippet}</pre>
      )}
    </div>
  );
}

function FixRow({ fix }) {
  return (
    <div className="fix-row">
      <div className="fix-header">
        <span className="fix-priority" data-priority={fix.priority}>{fix.priority}</span>
        <span className="fix-title">{fix.title}</span>
      </div>
      <p className="fix-explanation">{fix.explanation}</p>
      <div className="diff-wrap">
        <pre className="diff before">{fix.before}</pre>
        <pre className="diff after">{fix.after}</pre>
      </div>
    </div>
  );
}

function Dashboard({ passes, summary }) {
  const allIssues = Object.values(passes).flatMap(p => p.result?.issues || []);
  const byLang = {};
  allIssues.forEach(i => { byLang[i.category] = (byLang[i.category] || 0) + 1; });

  return (
    <div className="dashboard">
      <div className="dash-grid">
        <div className="dash-card">
          <div className="dash-num">{summary?.score ?? '—'}</div>
          <div className="dash-lbl">Code score</div>
        </div>
        <div className="dash-card">
          <div className="dash-num">{summary?.totalIssues ?? '—'}</div>
          <div className="dash-lbl">Total issues</div>
        </div>
        <div className="dash-card">
          <div className="dash-num" style={{ color: '#E24B4A' }}>{summary?.critical ?? '—'}</div>
          <div className="dash-lbl">Critical</div>
        </div>
        <div className="dash-card">
          <div className="dash-num" style={{ color: '#639922' }}>{summary?.suggestions ?? '—'}</div>
          <div className="dash-lbl">Suggestions</div>
        </div>
      </div>
      <div className="issue-breakdown">
        <h3>Issues by category</h3>
        {Object.entries(byLang).map(([cat, count]) => (
          <div key={cat} className="breakdown-row">
            <span className="breakdown-cat">{cat}</span>
            <div className="breakdown-bar-wrap">
              <div className="breakdown-bar" style={{ width: `${(count / allIssues.length) * 100}%` }} />
            </div>
            <span className="breakdown-count">{count}</span>
          </div>
        ))}
        {allIssues.length === 0 && <p className="empty-state">Run a review to see the breakdown.</p>}
      </div>
    </div>
  );
}
