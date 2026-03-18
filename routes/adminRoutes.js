const express = require('express');
const { getDb } = require('../config/db');

const router = express.Router();

router.get('/analytics', async (req, res, next) => {
    try {
        const adminKey = req.headers['x-admin-key'];
        
        if (!process.env.ADMIN_KEY) return res.status(500).json({ error: 'Server misconfigured. Missing ADMIN_KEY in env.' });
        if (adminKey !== process.env.ADMIN_KEY) {
            return res.status(403).json({ error: 'Unauthorized. Invalid Admin Key.' });
        }

        const db = await getDb();
        const analytics = await db.get('SELECT * FROM analytics WHERE id = 1');
        
        res.json({ success: true, data: analytics });
    } catch (err) {
        next(err);
    }
});

router.get('/users', async (req, res, next) => {
    try {
        const adminKey = req.headers['x-admin-key'];
        if (!process.env.ADMIN_KEY) return res.status(500).json({ error: 'Server misconfigured. Missing ADMIN_KEY in env.' });
        if (adminKey !== process.env.ADMIN_KEY) return res.status(403).json({ error: 'Unauthorized.' });

        const db = await getDb();
        const users = await db.all('SELECT id, email, plan, usage_count, is_suspended FROM users');
        res.json({ success: true, data: users });
    } catch (err) {
        next(err);
    }
});

router.post('/user-action', async (req, res, next) => {
    try {
        const adminKey = req.headers['x-admin-key'];
        if (!process.env.ADMIN_KEY) return res.status(500).json({ error: 'Server misconfigured. Missing ADMIN_KEY in env.' });
        if (adminKey !== process.env.ADMIN_KEY) return res.status(403).json({ error: 'Unauthorized.' });

        const { userId, action, suspendStatus } = req.body;
        const db = await getDb();
        
        if (action === 'reset') {
            await db.run('UPDATE users SET usage_count = 0 WHERE id = ?', [userId]);
            return res.json({ success: true, message: 'Usage reset to 0' });
        } else if (action === 'suspend') {
            await db.run('UPDATE users SET is_suspended = ? WHERE id = ?', [suspendStatus ? 1 : 0, userId]);
            return res.json({ success: true, message: suspendStatus ? 'User suspended' : 'User unsuspended' });
        }
        res.status(400).json({ error: 'Invalid action' });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
