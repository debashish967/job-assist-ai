require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { getDb } = require('./config/db');

// Import routes
const authRoutes = require('./routes/authRoutes');
const aiRoutes = require('./routes/aiRoutes');
const exportRoutes = require('./routes/exportRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Database initialization check
getDb().then(() => {
    console.log('Database initialized.');
}).catch(err => {
    console.error('Database initialization failed:', err);
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', exportRoutes);
app.use('/api/pay', paymentRoutes);
app.use('/api/admin', adminRoutes);

// General 404 handler
app.use((req, res, next) => {
    res.status(404).json({ error: 'Route not found' });
});

// Robust Error Handling Middleware to prevent "e is not a function" and crash issues
app.use((err, req, res, next) => {
    console.error('Unhandled Server Error:', err.message, err.stack);
    
    // Default error status and message
    const status = err.status || 500;
    const message = err.message || 'Internal Server Error';
    
    res.status(status).json({
        success: false,
        error: message
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});
