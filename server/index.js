const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const path = require('path');
const os = require('os');

// Import database to initialize schema
require('./db');

// Import routes
const questionsRouter = require('./routes/questions');
const leaderboardRouter = require('./routes/leaderboard');
const adminRouter = require('./routes/admin');
const playersRouter = require('./routes/players');
const sessionRouter = require('./routes/session');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

const PORT = 3000;
const ADMIN_PIN = process.env.ADMIN_PIN || '1234';

// Make io available to routes
app.set('io', io);

// Middleware
app.use(express.json());

// Serve static files from public directory
app.use(express.static(path.join(__dirname, '..', 'public')));

// Mount API routes
app.use('/api/questions', questionsRouter);
app.use('/api/leaderboard', leaderboardRouter);
app.use('/api/admin', adminRouter);
app.use('/api/players', playersRouter);
app.use('/api/session', sessionRouter);

// Helper function to get local LAN IP
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Skip internal (loopback) and non-IPv4 addresses
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log(`✅ Client connected: ${socket.id}`);
  
  socket.on('disconnect', () => {
    console.log(`❌ Client disconnected: ${socket.id}`);
  });
});

// Start server
httpServer.listen(PORT, '0.0.0.0', () => {
  const localIP = getLocalIP();
  console.log('\n🎲 LAN Betting App Server Running!\n');
  console.log(`📍 Local:   http://localhost:${PORT}`);
  console.log(`📍 Network: http://${localIP}:${PORT}`);
  console.log(`\n🔐 Admin PIN: ${ADMIN_PIN}`);
  console.log('\n👥 Share the Network URL with friends on your LAN!\n');
});
