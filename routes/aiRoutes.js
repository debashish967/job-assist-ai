const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { getDb } = require('../config/db');
const jsonwebtoken = require('jsonwebtoken');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_for_development';

// Setup Google Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'dummy_key');

// Setup Multer for memory storage
const upload = multer({ 
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Optional auth & usage limits middleware
const optionalAuthAndLimit = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
        // Anonymous user, frontend tracks via localStorage
        return next();
    }
    
    const token = authHeader.split(' ')[1];
    if (!token) return next();

    try {
        const decoded = jsonwebtoken.verify(token, JWT_SECRET);
        const db = await getDb();
        const user = await db.get('SELECT * FROM users WHERE id = ?', [decoded.id]);
        
        if (user) {
            if (user.is_suspended) {
                return res.status(403).json({ error: 'Your account is suspended. Please contact support.', upgradeRequired: false });
            }

            // Revert expired plans
            if (user.plan_expiry && new Date() > new Date(user.plan_expiry)) {
                await db.run('UPDATE users SET plan = ?, plan_expiry = NULL WHERE id = ?', ['free', user.id]);
                user.plan = 'free';
            }

            // Feature checks based on plan. Only Pro can do Interview. Plus can do Resume Optimize.
            // If the user plan is free, block them if usage is 10+
            if (user.plan === 'free' && user.usage_count >= 10) {
                return res.status(403).json({ error: 'Usage limit reached. Upgrade to Pro.', upgradeRequired: true });
            }

            // Route specific access control
            if (req.path === '/interview' && user.plan !== 'pro') {
                return res.status(403).json({ error: 'Interview prep requires Pro plan.', upgradeRequired: true });
            }

            if ((req.path === '/optimize' || req.path === '/cover-letter') && user.plan === 'free') {
                return res.status(403).json({ error: 'This feature requires Plus or Pro plan.', upgradeRequired: true });
            }

            // Increment DB usage
            await db.run('UPDATE users SET usage_count = usage_count + 1 WHERE id = ?', [user.id]);
            await db.run('UPDATE analytics SET total_usage = total_usage + 1 WHERE id = 1');
            req.user = user;
        }
    } catch (err) {
        console.error('Auth verification failed optionally:', err.message);
    }
    next();
};

// Extractor Route
router.post('/upload', upload.single('resume'), async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        let extractedText = '';
        const mimetype = req.file.mimetype;
        const originalname = req.file.originalname.toLowerCase();

        if (mimetype === 'application/pdf' || originalname.endsWith('.pdf')) {
            const pdfData = await pdfParse(req.file.buffer);
            extractedText = pdfData.text;
        } else if (mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || originalname.endsWith('.docx')) {
            const docData = await mammoth.extractRawText({ buffer: req.file.buffer });
            extractedText = docData.value;
        } else {
            return res.status(400).json({ error: 'Unsupported file format. Please upload PDF or DOCX.' });
        }

        if (!extractedText.trim()) {
            return res.status(400).json({ error: 'Could not extract text from the document.' });
        }

        res.json({ success: true, text: extractedText });
    } catch (err) {
        next(err);
    }
});

// Helper for calling Gemini
async function analyzeWithGemini(prompt) {
    if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your_gemini_api_key_here') {
        // Mock response if no key is provided
        return "Gemini API key is not configured across the environment. Please add it to your .env file to see real AI results. This is a mock response.";
    }
    
    const MODEL = "gemini-2.5-flash";
    const maxRetries = 2;
    const delay = 3000;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            console.log("Using model:", MODEL);
            const model = genAI.getGenerativeModel({ model: MODEL });
            const result = await model.generateContent(prompt);
            return result.response.text();
        } catch (e) {
            console.error(`Gemini error (Attempt ${attempt + 1}):`, e.message);
            if (attempt === maxRetries) {
                throw new Error('AI is currently busy, please try again in a few seconds');
            }
            await new Promise(res => setTimeout(res, delay));
        }
    }
}


router.post('/optimize', optionalAuthAndLimit, async (req, res, next) => {
    try {
        const { resume, jd } = req.body;
        if (!resume || !jd) return res.status(400).json({ error: 'Resume text and Job Description are required' });

        const prompt = `Rewrite the following resume to be strictly ATS optimized according to the job description. Do NOT add any fake details, skills, or experience that isn't in the original resume. Improve the phrasing to be more professional and align with the JD where the candidate actually possesses the skills.

STRICT RULES FOR AI OUTPUT:
* DO NOT include any explanations
* DO NOT include "Key Changes" or reasoning
* DO NOT add markdown (no ** or --- or ###)
* DO NOT add extra headings
* RETURN ONLY the formatted resume text
* Keep it clean and professional

FORMAT STRICTLY LIKE THIS:
NAME
Location | Phone | Email | LinkedIn | GitHub

PROFESSIONAL SUMMARY
3-4 lines summary

SKILLS
• Skill 1
• Skill 2

WORK EXPERIENCE
Job Title - Company
Dates
• Achievement

PROJECTS
Project Name
• Description

EDUCATION
Degree - University
Year

Resume: ${resume}

Job Desc: ${jd}`;
        let output = await analyzeWithGemini(prompt);
        
        // Clean response
        output = output.replace(/\*\*/g, '').replace(/---/g, '').replace(/###/g, '');
        
        // Optional safety filter
        const keyChangesIndex = output.toLowerCase().indexOf('key changes');
        if (keyChangesIndex !== -1) {
            output = output.substring(0, keyChangesIndex).trim();
        }
        const rationaleIndex = output.toLowerCase().indexOf('rationale');
        if (rationaleIndex !== -1) {
            output = output.substring(0, rationaleIndex).trim();
        }
        
        // update stats
        const db = await getDb();
        await db.run('UPDATE analytics SET resume_generated = resume_generated + 1 WHERE id = 1');

        res.json({ success: true, optimized_resume: output });
    } catch (err) {
        next(err);
    }
});

router.post('/cover-letter', optionalAuthAndLimit, async (req, res, next) => {
    try {
        const { resume, jd } = req.body;
        if (!resume || !jd) return res.status(400).json({ error: 'Resume text and Job Description are required' });

        const prompt = `Write a tailored, professional ATS-friendly cover letter based on the candidate's resume applying for the given job description. 

STRICT RULES:
* Replace ALL placeholders with actual user data from the resume.
* If data is not available, REMOVE the placeholder completely.
* DO NOT show brackets like [Your Name] or [Company Name].
* DO NOT include markdown like **, ###, or ---.
* Keep it clean and professional.

FORMAT TO FOLLOW STRICTLY:
Debashish Borah
Phone | Email | LinkedIn | GitHub
Location

Date

Hiring Manager / Hiring Team
Company Name

Subject: Application for Role

Dear Hiring Manager,

Professional letter content here.

Sincerely,
Debashish Borah

Resume: ${resume}

Job Desc: ${jd}`;
        let output = await analyzeWithGemini(prompt);
        
        // CLEANUP FILTER (IMPORTANT)
        output = output.replace(/\*\*/g, '').replace(/---/g, '').replace(/###/g, ''); // Remove Markdown
        output = output.replace(/\[.*?\]/g, ''); // Removes any leftover [placeholder]
        
        res.json({ success: true, cover_letter: output });
    } catch (err) {
        next(err);
    }
});

router.post('/interview', optionalAuthAndLimit, async (req, res, next) => {
    try {
        const { jd } = req.body;
        if (!jd) return res.status(400).json({ error: 'Job Description is required' });

        const prompt = `Generate interview preparation material based on this job description. Include Easy, Medium, and Hard questions along with suggested answers and overall interview tips. Structure it cleanly.\n\nJob Desc: ${jd}`;
        const output = await analyzeWithGemini(prompt);
        
        // update stats
        const db = await getDb();
        await db.run('UPDATE analytics SET interviews = interviews + 1 WHERE id = 1');

        res.json({ success: true, interview_prep: output });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
