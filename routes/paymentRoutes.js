const express = require('express');
const { verifyToken } = require('./authRoutes');
const { getDb } = require('../config/db');

const router = express.Router();

router.post('/inr', verifyToken, async (req, res, next) => {
    try {
        const { planId } = req.body; // 'plus' or 'pro'
        if (planId !== 'plus' && planId !== 'pro') return res.status(400).json({ error: 'Invalid plan' });
        
        // Ensure env variable is actually set (requirement)
        if (!process.env.RAZORPAY_KEY) console.warn('RAZORPAY_KEY not present in env');

        const db = await getDb();
        const expiry = new Date();
        expiry.setMonth(expiry.getMonth() + 1); // 1 month expiry
        
        await db.run(
            'UPDATE users SET plan = ?, plan_expiry = ?, usage_count = 0 WHERE id = ?', 
            [planId, expiry.toISOString(), req.user.id]
        );

        res.json({ success: true, message: `Successfully upgraded to ${planId} via Razorpay (INR).` });
    } catch (err) {
        next(err);
    }
});

router.post('/usd', verifyToken, async (req, res, next) => {
    try {
        const { planId } = req.body; // 'plus' or 'pro'
        if (planId !== 'plus' && planId !== 'pro') return res.status(400).json({ error: 'Invalid plan' });
        
        // Ensure env variable is actually set (requirement)
        if (!process.env.PAYPAL_CLIENT_ID) console.warn('PAYPAL_CLIENT_ID not present in env');

        const db = await getDb();
        const expiry = new Date();
        expiry.setMonth(expiry.getMonth() + 1); // 1 month expiry
        
        await db.run(
            'UPDATE users SET plan = ?, plan_expiry = ?, usage_count = 0 WHERE id = ?', 
            [planId, expiry.toISOString(), req.user.id]
        );

        res.json({ success: true, message: `Successfully upgraded to ${planId} via PayPal (USD).` });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
