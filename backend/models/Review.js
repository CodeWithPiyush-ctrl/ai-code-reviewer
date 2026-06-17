const mongoose = require('mongoose');

const issueSchema = new mongoose.Schema({
  id: String, severity: String, title: String,
  description: String, line: Number, code_snippet: String, category: String,
}, { _id: false });

const reviewSchema = new mongoose.Schema({
  userId:    { type: String, default: 'anonymous' },
  filename:  { type: String, default: 'untitled' },
  language:  String,
  code:      { type: String, select: false }, // don't return code in list queries
  results:   mongoose.Schema.Types.Mixed,
  summary: {
    totalIssues:  Number,
    critical:     Number,
    warnings:     Number,
    suggestions:  Number,
    score:        Number,
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Review', reviewSchema);
