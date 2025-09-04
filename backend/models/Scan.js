// backend/models/Scan.js
const mongoose = require('mongoose');

const scanSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
  target: { type: String, required: true },
  
  // --- FIX: REPLACED OLD scanType FIELD ---
  scanType: { type: String, required: true, enum: ['nmap', 'openvas'] }, // Main tool type
  subScanType: { type: String, required: true }, // Specific option for the tool
  
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
  markdownReport: { type: String, required: true },
  isScheduled: { type: Boolean, default: false },
  schedule: {
    type: {
      type: String,
      enum: ['fixed', 'custom'],
      required: function() { return this.status === 'scheduled'; }
    },
    interval: {
      type: mongoose.Schema.Types.Mixed,
      required: function() { return this.status === 'scheduled'; }
    },
    nextRun: {
      type: Date
    },
    isActive: { type: Boolean, default: true }
  },
  status: {
    type: String,
    enum: ['pending', 'running', 'completed', 'failed', 'scheduled', 'cancelled'],
    default: 'pending'
  },
}, { timestamps: true });

scanSchema.index({ 'schedule.nextRun': 1, 'schedule.isActive': 1 });

module.exports = mongoose.models.Scan || mongoose.model('Scan', scanSchema);