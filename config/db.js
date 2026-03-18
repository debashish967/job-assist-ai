const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

// Initialize database
async function initDb() {
    const db = await open({
        filename: path.join(__dirname, '..', 'database.sqlite'),
        driver: sqlite3.Database
    });

    // Create users table
    await db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE,
            password TEXT,
            plan TEXT DEFAULT 'free',
            usage_count INTEGER DEFAULT 0,
            plan_expiry DATETIME,
            is_suspended BOOLEAN DEFAULT 0
        )
    `);

    // Add is_suspended to existing table if missing
    try {
        await db.exec('ALTER TABLE users ADD COLUMN is_suspended BOOLEAN DEFAULT 0');
    } catch(err) {
        // Ignore if column already exists
    }

    // Create analytics table
    await db.exec(`
        CREATE TABLE IF NOT EXISTS analytics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            total_users INTEGER DEFAULT 0,
            total_usage INTEGER DEFAULT 0,
            resume_generated INTEGER DEFAULT 0,
            downloads INTEGER DEFAULT 0,
            interviews INTEGER DEFAULT 0
        )
    `);

    // Initialize analytics row if empty
    const analyticsRow = await db.get('SELECT * FROM analytics WHERE id = 1');
    if (!analyticsRow) {
        await db.run('INSERT INTO analytics (id) VALUES (1)');
    }

    return db;
}

let dbInstance = null;

async function getDb() {
    if (!dbInstance) {
        dbInstance = await initDb();
    }
    return dbInstance;
}

module.exports = { getDb };
