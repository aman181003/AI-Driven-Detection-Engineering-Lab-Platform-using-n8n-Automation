// backend/server.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const scheduler = require('./services/scheduler'); // <-- FIX: Import the instance

const authRoutes = require('./routes/auth');
const apiRoutes = require('./routes/api');
const scanRoutes = require('./routes/scans');

const app = express();

// Enable CORS (restrict to frontend origin in production)
app.use(cors()); // Note: You might need more specific CORS config for production
app.use(express.json());

// Connect to MongoDB
mongoose.connect(process.env.DB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('Failed to connect to MongoDB', err));

// Mount routes
app.use('/api', authRoutes);
app.use('/api', apiRoutes);
app.use('/api', scanRoutes);

app.get('/health', (_, res) => res.send('OK'));

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

// --- THE FIX ---
// The 'scheduler' variable is already the instance we need.
// We just need to call the start() method on it.
scheduler.start();

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  scheduler.stop();
  server.close(() => {
    console.log('Server closed');
    mongoose.connection.close(false, () => {
      console.log('MongoDB connection closed');
      process.exit(0);
    });
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  scheduler.stop();
  server.close(() => {
    console.log('Server closed');
    mongoose.connection.close(false, () => {
      console.log('MongoDB connection closed');
      process.exit(0);
    });
  });
});