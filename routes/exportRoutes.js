const express = require('express');
const { Document, Packer, Paragraph, TextRun } = require('docx');
const { getDb } = require('../config/db');

const router = express.Router();

router.post('/download/docx', async (req, res, next) => {
    try {
        const { text } = req.body;
        if (!text) return res.status(400).json({ error: 'Text content is required' });

        // Update stats
        const db = await getDb();
        await db.run('UPDATE analytics SET downloads = downloads + 1 WHERE id = 1');

        // Simple text to paragraphs conversion
        const lines = text.split(/\r?\n/);
        const paragraphs = lines.map(line => {
            const t = line.trim();
            if (t === '') {
                return new Paragraph({ text: "", spacing: { after: 200 } });
            } else if (t.startsWith('•') || t.startsWith('-')) {
                return new Paragraph({
                    text: t.replace(/^[•-]\s*/, ''),
                    bullet: { level: 0 },
                    spacing: { after: 120 }
                });
            } else if (t === t.toUpperCase() && t.length > 3) {
                // Heading
                return new Paragraph({
                    children: [
                        new TextRun({ text: t, bold: true, size: 28 })
                    ],
                    spacing: { before: 240, after: 120 }
                });
            } else {
                // Normal
                return new Paragraph({
                    children: [
                        new TextRun({ text: t, font: "Calibri", size: 24 })
                    ],
                    spacing: { after: 120 }
                });
            }
        });

        const doc = new Document({
            sections: [{
                properties: {},
                children: paragraphs
            }]
        });

        const buffer = await Packer.toBuffer(doc);

        res.setHeader('Content-Disposition', 'attachment; filename=optimized_resume.docx');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        res.end(buffer);
    } catch (err) {
        next(err);
    }
});

// Public route for visitors count
router.get('/visitors', async (req, res, next) => {
    try {
        const db = await getDb();
        const analytics = await db.get('SELECT total_users FROM analytics WHERE id = 1');
        res.json({ success: true, count: analytics ? analytics.total_users : 0 });
    } catch (err) {
        res.json({ success: true, count: 0 }); // safe fallback
    }
});

module.exports = router;
