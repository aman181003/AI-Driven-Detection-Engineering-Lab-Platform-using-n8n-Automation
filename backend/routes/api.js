// backend/routes/api.js
const express = require('express');
const fetch = require('node-fetch');
const auth = require('../middleware/auth');
const Scan = require('../models/Scan');
const router = express.Router();
const scheduler = require('../services/scheduler');

const calculateNextRun = (schedule) => {
    const now = new Date();
    if (schedule.type === 'fixed') {
        const intervals = { 'daily': 86400000, 'weekly': 604800000, 'monthly': 2592000000 };
        return new Date(now.getTime() + (intervals[schedule.interval] || intervals.daily));
    } else if (schedule.type === 'custom' && schedule.interval) {
        const { days = 0, hours = 0, minutes = 0 } = schedule.interval;
        const totalMilliseconds = (days * 86400000) + (hours * 3600000) + (minutes * 60000);
        return new Date(now.getTime() + Math.max(60000, totalMilliseconds));
    }
    return now;
};

// --- FIX: UPDATED TO ACCEPT SEPARATE SCAN AND SUB-SCAN TYPES ---
router.post('/scan', auth, async (req, res) => {
    try {
        // Now expecting scanType and subScanType
        const { target, scanType, subScanType, isScheduled, schedule } = req.body;
        
        if (isScheduled && schedule) {
            const newScheduledScan = new Scan({
                userId: req.user.userId,
                target,
                scanType,     // e.g., 'nmap'
                subScanType,  // e.g., '-sS'
                startTime: new Date(), endTime: new Date(),
                markdownReport: 'This is a scheduled scan template.',
                isScheduled: true,
                schedule: { ...schedule, nextRun: new Date(Date.now() + 5000), isActive: true },
                status: 'scheduled'
            });
            await newScheduledScan.save();
            return res.status(202).json({ message: 'Scan series has been scheduled.', scanId: newScheduledScan._id });
        } else {
            const newScan = new Scan({
                userId: req.user.userId,
                target,
                scanType,     // e.g., 'nmap'
                subScanType,  // e.g., '-sS'
                startTime: new Date(), endTime: new Date(),
                markdownReport: 'Scan is starting...',
                isScheduled: false, schedule: null, status: 'pending'
            });
            await newScan.save();
            await scheduler.triggerScan(newScan);
            res.status(202).json({ message: 'Scan initiated successfully.', scanId: newScan._id });
        }
    } catch (error) {
        console.error("❌ Scan initiation error:", error);
        res.status(500).send('Error initiating scan.');
    }
});

router.post('/scans/complete', async (req, res) => {
    try {
        const { scanId, markdownReport } = req.body;
        if (!scanId || !markdownReport) return res.status(400).send('Missing scanId or markdownReport');
        const completedScan = await Scan.findByIdAndUpdate(
            scanId, { status: 'completed', markdownReport: markdownReport, endTime: new Date() }, { new: true }
        );
        if (!completedScan) return res.status(404).send('Scan not found');
        console.log(`✅ Scan instance ${scanId} completed and report saved.`);
        res.status(200).send('Report received and processed.');
    } catch (error) {
        console.error("❌ Error completing scan:", error);
        res.status(500).send('Error saving completed report.');
    }
});

router.get('/scheduled-scans', auth, async (req, res) => {
    try {
        const scheduledScans = await Scan.find({
            userId: req.user.userId,
            isScheduled: true,
            status: 'scheduled',
            'schedule.isActive': true
        }).select('_id scanType subScanType target schedule status createdAt').sort({ 'schedule.nextRun': 1 });
        res.json(scheduledScans);
    } catch (error) {
        res.status(500).send('Error fetching scheduled scans.');
    }
});

router.delete('/scheduled-scans/:id', auth, async (req, res) => {
    try {
        const scanToCancel = await Scan.findById(req.params.id);
        if (!scanToCancel || scanToCancel.userId.toString() !== req.user.userId) {
            return res.status(404).send('Scheduled scan not found.');
        }
        await Scan.findByIdAndUpdate(scanToCancel._id, {
            $set: { 'schedule.isActive': false, status: 'cancelled' }
        });
        res.json({ message: 'Scheduled scan series cancelled successfully.' });
    } catch (error) {
        console.error("Error cancelling scheduled scan series:", error);
        res.status(500).send('Error cancelling scheduled scan series.');
    }
});

module.exports = router;