// backend/services/scheduler.js
const Scan = require('../models/Scan');
const fetch = require('node-fetch');

const calculateNextRun = (schedule) => {
  const now = new Date();
  if (schedule.type === 'fixed') {
    const intervals = { daily: 86400000, weekly: 604800000, monthly: 2592000000 };
    return new Date(now.getTime() + (intervals[schedule.interval] || intervals.daily));
  } else if (schedule.type === 'custom' && schedule.interval) {
    const { days = 0, hours = 0, minutes = 0 } = schedule.interval;
    const totalMilliseconds = (days * 86400000) + (hours * 3600000) + (minutes * 60000);
    return new Date(now.getTime() + Math.max(60000, totalMilliseconds));
  }
  return now;
};

class SchedulerService {
  constructor() {
    this.intervalId = null;
    this.isProcessing = false;
  }

  async cleanupStaleScans() {
    const oneHourAgo = new Date(Date.now() - 3600000);
    try {
      const result = await Scan.updateMany(
        { status: 'running', updatedAt: { $lt: oneHourAgo } },
        { $set: { status: 'failed', markdownReport: 'Scan timed out and was marked as failed.' } }
      );
      if (result.modifiedCount > 0) {
        console.log(`🧹 Cleaned up ${result.modifiedCount} stale scans.`);
      }
    } catch (error) {
      console.error('Error during stale scan cleanup:', error);
    }
  }

  start() {
    console.log('Scheduler started. Checking for due scans every 10 seconds.');
    this.cleanupStaleScans();
    this.intervalId = setInterval(() => this.checkScheduledScans(), 10000);
  }

  stop() {
    if (this.intervalId) clearInterval(this.intervalId);
    console.log('Scheduler stopped.');
  }

  async checkScheduledScans() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      const now = new Date();
      const dueTemplates = await Scan.find({
        status: 'scheduled',
        'schedule.isActive': true,
        'schedule.nextRun': { $lte: now }
      });

      if (dueTemplates.length > 0) {
        console.log(`📌 Found ${dueTemplates.length} scheduled scan series due to run.`);
      }

      for (const template of dueTemplates) {
        console.log(`Processing template ${template._id} for target: ${template.target}`);

        // Create new scan instance for history
        const scanInstance = new Scan({
          userId: template.userId,
          target: template.target,
          scanType: template.scanType,
          subScanType: template.subScanType, // Copy subScanType
          startTime: new Date(),
          endTime: new Date(),
          markdownReport: 'Scan is pending execution...',
          isScheduled: true,
          schedule: null,
          status: 'pending'
        });

        await scanInstance.save();
        console.log(`📄 Created new scan instance ${scanInstance._id} for history.`);

        const nextRunTime = calculateNextRun(template.schedule);
        await Scan.findByIdAndUpdate(template._id, { 'schedule.nextRun': nextRunTime });
        console.log(`🗓️ Updated template ${template._id}. Next run scheduled for: ${nextRunTime.toLocaleString()}`);

        await this.triggerScan(scanInstance);
      }
    } catch (error) {
      console.error('❌ Error during scheduler check:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  async triggerScan(scanToRun) {
    try {
      console.log(`🚀 Triggering scan for instance ${scanToRun._id}`);

      // Mark scan as running immediately
      await Scan.findByIdAndUpdate(scanToRun._id, {
        status: 'running',
        startTime: new Date()
      });

      // Send scan request to n8n (fire and forget)
      fetch(process.env.N8N_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            target: scanToRun.target,
            scanType: scanToRun.scanType,
            subScanType: scanToRun.subScanType,
            scanId: scanToRun._id.toString(),
            startTime: new Date().toISOString()   // add timestamp in ISO format
        })
      })
        .then(res => {
          if (!res.ok) {
            console.error(`❌ n8n responded with error: ${res.status} ${res.statusText}`);
          }
        })
        .catch(err => console.error('❌ Error sending scan to n8n:', err));

      // ✅ Don’t update status here — let /scans/complete handle it
    } catch (error) {
      console.error(`❌ Error triggering scan ${scanToRun._id}:`, error);
      await Scan.findByIdAndUpdate(scanToRun._id, {
        status: 'failed',
        markdownReport: `Failed: ${error.message}`
      });
    }
  }
}

module.exports = new SchedulerService();