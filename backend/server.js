require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');

const reviewRoutes = require('./routes/review');
const historyRoutes = require('./routes/history');
const authRoutes = require('./routes/auth');
const { handleSocketReview } = require('./services/socketReviewService');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || 'http://localhost:3000', methods: ['GET', 'POST'] }
});

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:3000' }));
app.use(express.json({ limit: '1mb' }));

const limiter = rateLimit({ windowMs: 60 * 1000, max: 20, message: 'Too many requests, slow down.' });
app.use('/api/', limiter);

app.use('/api/auth', authRoutes);
app.use('/api/review', reviewRoutes);
app.use('/api/history', historyRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok', version: '1.0.0' }));

// Socket.io — real-time streaming reviews
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  socket.on('start_review', (data) => handleSocketReview(socket, data));
  socket.on('disconnect', () => console.log('Client disconnected:', socket.id));
});

mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/code-reviewer')
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.warn('MongoDB not connected (running without DB):', err.message));

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
