// backend/routes/scans.js
const express = require('express');
const mongoose = require('mongoose');
const Scan = require('../models/Scan');
const auth = require('../middleware/auth');
const PDFDocument = require('pdfkit');

const router = express.Router();

// GET /api/scans (No changes from last version)
router.get('/scans', auth, async (req, res) => {
  try {
    const scans = await Scan.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(req.user.userId) } },
      { $addFields: { sortPriority: { $cond: { if: { $and: [ { $eq: ['$status', 'scheduled'] }, { $eq: [ { $type: '$schedule' }, 'object' ] }, { $eq: ['$schedule.isActive', true] } ] }, then: 0, else: 1 } } } },
      { $sort: { sortPriority: 1, createdAt: -1 } },
      { $project: { _id: 1, scanType: 1, subScanType: 1, target: 1, status: 1, startTime: 1, endTime: 1, schedule: 1, isScheduled: 1, createdAt: 1 } }
    ]);
    res.json(scans);
  } catch (err) {
    console.error("❌ Error fetching scan history with aggregation:", err);
    res.status(500).send('Error fetching scan history.');
  }
});

// GET /api/scans/:id/report (No changes)
router.get('/scans/:id/report', auth, async (req, res) => {
  try {
    const scan = await Scan.findById(req.params.id);
    if (!scan || scan.userId.toString() !== req.user.userId) {
      return res.status(404).send('Scan report not found.');
    }
    if (scan.status !== 'completed') {
      return res.status(200).json({ markdownReport: "Scan is currently running or pending..." });
    }
    res.json({ markdownReport: scan.markdownReport });
  } catch (err) {
    console.error("Error fetching scan report:", err);
    res.status(500).send('Error fetching scan report.');
  }
});

// --- FIX: ADDED NEW DELETE/CANCEL ROUTE ---
router.delete('/scans/:id', auth, async (req, res) => {
    try {
        // Use findOneAndDelete with both _id and userId to ensure a user can only delete their own scans.
        // This is a single, atomic, and secure operation.
        const deletedScan = await Scan.findOneAndDelete({
            _id: req.params.id,
            userId: req.user.userId
        });

        // If nothing was deleted, it means the scan either didn't exist or belonged to another user.
        if (!deletedScan) {
            return res.status(404).send('Scan not found or access denied.');
        }

        console.log(`🗑️ Scan ${req.params.id} deleted successfully by user ${req.user.userId}.`);
        res.status(200).json({ message: 'Scan deleted successfully.' });

    } catch (err) {
        console.error("Error deleting scan:", err);
        res.status(500).send('Error deleting scan.');
    }
});


// GET /api/scans/:id/report-pdf (No changes)
router.get('/scans/:id/report-pdf', auth, async (req, res) => {
  try {
    const scan = await Scan.findById(req.params.id);
    if (!scan || scan.userId.toString() !== req.user.userId) {
      return res.status(404).send('Scan report not found.');
    }
    if (scan.status !== 'completed') {
      return res.status(400).send('Cannot generate PDF for a scan that is not complete.');
    }
    const doc = new PDFDocument({ margin: 50 });
    res.setHeader('Content-Disposition', `attachment; filename=report-${scan._id}.pdf`);
    res.setHeader('Content-Type', 'application/pdf');
    doc.pipe(res);
    doc.fontSize(20).font('Helvetica-Bold').text('Automated Vulnerability Assessment Report', { align: 'center' });
    doc.moveDown(2);
    doc.fontSize(12).font('Helvetica-Bold').text('Scope of Assessment');
    doc.font('Helvetica').text(`Target IP: ${scan.target || 'N/A'}`);
    doc.text(`Scan Type: Nmap ${scan.subScanType || ''}`);
    doc.text(`Completed On (UTC): ${new Date(scan.endTime).toUTCString()}`);
    doc.moveDown(2);
    doc.fontSize(14).font('Helvetica-Bold').text('Scan Report Details');
    doc.moveDown();
    if (scan.markdownReport) {
      const reportLines = scan.markdownReport.split('\n');
      doc.fontSize(9).font('Helvetica');
      reportLines.forEach(line => {
        const cleanedLine = line
          .replace(/## /g, '').replace(/### /g, '').replace(/#### /g, '').replace(/# /g, '')
          .replace(/> /g, '  ').replace(/\*\*/g, '').replace(/`/g, '');
        doc.text(cleanedLine, { paragraphGap: 2 });
      });
    } else {
      doc.fontSize(12).font('Helvetica').text('No report content available.');
    }
    doc.end();
  } catch (err) {
    console.error('PDF generation error:', err);
    res.status(500).send('Error generating PDF report.');
  }
});

module.exports = router;