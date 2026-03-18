const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jwt-simple'); // oh wait, let's use jsonwebtoken
const jsonwebtoken = require('jsonwebtoken');
const { getDb } = require('../config/db');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_for_development';

// Simple middleware to verify token (exported for other routes)
const verifyToken = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
        return res.status(401).json({ error: 'No token provided' });
    }
    
    const token = authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Invalid token format' });

    try {
        const decoded = jsonwebtoken.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
};

// Track usage middleware
const checkUsageLimit = async (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    
    try {
        const db = await getDb();
        const user = await db.get('SELECT * FROM users WHERE id = ?', [req.user.id]);
        
        if (!user) return res.status(404).json({ error: 'User not found' });

        // Check if plan expired and revert if necessary
        if (user.plan_expiry) {
            const expiryDate = new Date(user.plan_expiry);
            if (new Date() > expiryDate) {
                await db.run('UPDATE users SET plan = ?, plan_expiry = NULL WHERE id = ?', ['free', user.id]);
                user.plan = 'free';
            }
        }

        // Limit check
        if (user.plan === 'free' && user.usage_count >= 10) {
            return res.status(403).json({ error: 'Usage limit reached. Upgrade to Pro.', upgradeRequired: true });
        }

        // Increment usage
        await db.run('UPDATE users SET usage_count = usage_count + 1 WHERE id = ?', [user.id]);
        
        // Update analytics
        await db.run('UPDATE analytics SET total_usage = total_usage + 1 WHERE id = 1');
        
        // Pass user plan info to request
        req.userPlan = user.plan;
        next();
    } catch (err) {
        console.error('Error in checkUsageLimit:', err);
        return res.status(500).json({ error: 'Server error checking usage limits' });
    }
};

// Register
router.post('/register', async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

        const db = await getDb();
        const existing = await db.get('SELECT * FROM users WHERE email = ?', [email]);
        if (existing) return res.status(400).json({ error: 'Email already exists' });

        const hashed = await bcrypt.hash(password, 10);
        const result = await db.run('INSERT INTO users (email, password) VALUES (?, ?)', [email, hashed]);
        
        // Update analytics
        await db.run('UPDATE analytics SET total_users = total_users + 1 WHERE id = 1');

        const token = jsonwebtoken.sign({ id: result.lastID, email }, JWT_SECRET, { expiresIn: '7d' });
        
        res.json({ success: true, token, user: { id: result.lastID, email, plan: 'free', usage: 0 } });
    } catch (err) {
        next(err);
    }
});

// Login
router.post('/login', async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

        const db = await getDb();
        const user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
        if (!user) return res.status(401).json({ error: 'Invalid credentials' });

        const match = await bcrypt.compare(password, user.password);
        if (!match) return res.status(401).json({ error: 'Invalid credentials' });

        const token = jsonwebtoken.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
        
        res.json({ success: true, token, user: { id: user.id, email: user.email, plan: user.plan, usage: user.usage_count } });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
module.exports.verifyToken = verifyToken;
module.exports.checkUsageLimit = checkUsageLimit;
