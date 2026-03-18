const API_URL = '/api';
const AI_URL = '/api/ai';
const AUTH_URL = '/api/auth';
const PAY_URL = '/api/pay';

// State
let token = localStorage.getItem('token') || null;
let userPlan = localStorage.getItem('userPlan') || 'free';
let parsedResumeText = '';
let isLoginMode = true;

// Toast Implementation replacing default alert
const toastContainer = document.getElementById('toastContainer');
const toastMsg = document.getElementById('toastMsg');
const closeToast = document.getElementById('closeToast');

window.alert = function(message) {
    if (!toastContainer) return;
    toastMsg.textContent = message;
    toastContainer.classList.remove('hidden');
    setTimeout(() => {
        toastContainer.classList.add('hidden');
    }, 4000);
};

if (closeToast) {
    closeToast.addEventListener('click', () => toastContainer.classList.add('hidden'));
}

// DOM Elements
const body = document.body;
const themeToggle = document.getElementById('themeToggle');
const authBtn = document.getElementById('authBtn');
const visitorCountLabel = document.getElementById('visitorCount');

const authModal = document.getElementById('authModal');
const closeAuth = document.getElementById('closeAuth');
const authTitle = document.getElementById('authTitle');
const authForm = document.getElementById('authForm');
const emailInput = document.getElementById('emailInput');
const passwordInput = document.getElementById('passwordInput');
const authSubmitBtn = document.getElementById('authSubmitBtn');
const toggleAuthMode = document.getElementById('toggleAuthMode');

const pricingModal = document.getElementById('pricingModal');
const closePricing = document.getElementById('closePricing');

const resumeUpload = document.getElementById('resumeUpload');
const fileNameDisplay = document.getElementById('fileName');
const jdInput = document.getElementById('jdInput');

const userDashUses = document.getElementById('userDashUses');
const userDashDownloads = document.getElementById('userDashDownloads');
const btnClearCache = document.getElementById('btnClearCache');

const btnOptimize = document.getElementById('btnOptimize');
const btnCoverLetter = document.getElementById('btnCoverLetter');
const btnInterview = document.getElementById('btnInterview');

const statusContainer = document.getElementById('statusContainer');
const loadingText = document.getElementById('loadingText');

const resultSection = document.getElementById('resultSection');
const outputContent = document.getElementById('outputContent');

const btnCopy = document.getElementById('btnCopy');
const btnDownloadDocx = document.getElementById('btnDownloadDocx');

// Initialization
function init() {
    updateAuthBtn();
    fetchVisitors();
    initTheme();
    updateDashboard();
}

function updateDashboard() {
    if (userDashUses) userDashUses.textContent = localStorage.getItem('anon_usage') || '0';
    if (userDashDownloads) userDashDownloads.textContent = localStorage.getItem('downloads_count') || '0';
}

function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        body.className = 'dark-mode';
    } else {
        body.className = 'light-mode';
    }
}

themeToggle.addEventListener('click', () => {
    if (body.classList.contains('light-mode')) {
        body.className = 'dark-mode';
        localStorage.setItem('theme', 'dark');
    } else {
        body.className = 'light-mode';
        localStorage.setItem('theme', 'light');
    }
});

// Visitors
async function fetchVisitors() {
    try {
        const res = await fetch(`${API_URL}/visitors`);
        const data = await res.json();
        if (data.success) {
            visitorCountLabel.textContent = `Visitors: ${data.count}`;
        }
    } catch(e) { console.error('Error fetching visitors'); }
}

// Auth UI Check
function updateAuthBtn() {
    if (token) {
        authBtn.textContent = 'Logout';
    } else {
        authBtn.textContent = 'Login / Sign Up';
    }
}

authBtn.addEventListener('click', () => {
    if (token) {
        // Logout
        token = null;
        userPlan = 'free';
        localStorage.removeItem('token');
        localStorage.removeItem('userPlan');
        updateAuthBtn();
        alert('Logged out successfully.');
    } else {
        openAuthModal();
    }
});

// Auth Modal
function openAuthModal() {
    authModal.classList.remove('hidden');
    isLoginMode = true;
    updateAuthModalUI();
}
closeAuth.addEventListener('click', () => authModal.classList.add('hidden'));

toggleAuthMode.addEventListener('click', (e) => {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    updateAuthModalUI();
});

function updateAuthModalUI() {
    if (isLoginMode) {
        authTitle.textContent = 'Login';
        authSubmitBtn.textContent = 'Login';
        toggleAuthMode.textContent = 'Need an account? Sign up';
    } else {
        authTitle.textContent = 'Sign Up';
        authSubmitBtn.textContent = 'Register';
        toggleAuthMode.textContent = 'Already have an account? Login';
    }
}

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const endpoint = isLoginMode ? '/login' : '/register';
    const email = emailInput.value;
    const password = passwordInput.value;

    try {
        const res = await fetch(`${AUTH_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        
        if (data.success) {
            token = data.token;
            userPlan = data.user.plan;
            localStorage.setItem('token', token);
            localStorage.setItem('userPlan', userPlan);
            updateAuthBtn();
            authModal.classList.add('hidden');
            emailInput.value = '';
            passwordInput.value = '';
            alert(`Successfully ${isLoginMode ? 'logged in' : 'registered'}!`);
        } else {
            alert(data.error || 'Authentication failed');
        }
    } catch(err) {
        alert('Server connection error.');
    }
});

// File Upload
resumeUpload.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    fileNameDisplay.textContent = file.name;
    
    const formData = new FormData();
    formData.append('resume', file);

    setLoading(true, "Extracting text...");
    try {
        const res = await fetch(`${AI_URL}/upload`, {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        if (data.success) {
            parsedResumeText = data.text;
            alert('Resume extracted successfully!');
        } else {
            alert(data.error || 'Error extracting text');
            fileNameDisplay.textContent = 'Extraction failed';
        }
    } catch(err) {
        alert('Error uploading file');
    } finally {
        setLoading(false);
    }
});

// Helper Headers
function getHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
}

// Check local usage if anonymous
function checkAnonymousUsage() {
    if (token) return true; // Let backend handle it

    let usage = parseInt(localStorage.getItem('anon_usage') || '0');
    if (usage >= 10) {
        openPricingModal();
        return false;
    }
    usage++;
    localStorage.setItem('anon_usage', usage);
    updateDashboard();
    return true;
}

if (btnClearCache) {
    btnClearCache.addEventListener('click', () => {
        if (confirm('Are you sure you want to clear your local usage and cache?')) {
            localStorage.removeItem('anon_usage');
            localStorage.removeItem('downloads_count');
            updateDashboard();
            alert('Cache cleared successfully!');
        }
    });
}

// Action Buttons
async function performAction(actionStr) {
    if (!parsedResumeText && actionStr !== 'interview') {
        alert('Please upload your resume');
        return;
    }
    const jd = jdInput.value.trim();
    if (!jd) {
        alert('Please enter job description');
        return;
    }

    if (!checkAnonymousUsage()) return;

    setLoading(true, 'Generating...');
    resultSection.classList.add('hidden');
    outputContent.textContent = '';

    let endpoint = '';
    let bodyData = { jd };
    
    if (actionStr !== 'interview') {
        bodyData.resume = parsedResumeText;
    }

    if (actionStr === 'optimize') endpoint = '/optimize';
    else if (actionStr === 'cover_letter') endpoint = '/cover-letter';
    else if (actionStr === 'interview') endpoint = '/interview';

    try {
        const res = await fetch(`${AI_URL}${endpoint}`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(bodyData)
        });
        const data = await res.json();

        if (data.upgradeRequired) {
            openPricingModal();
            return;
        }

        if (!data.success) {
            alert(data.error || 'An error occurred.');
            return;
        }

        resultSection.classList.remove('hidden');

        if (actionStr === 'optimize') {
            outputContent.textContent = data.optimized_resume;
        } else if (actionStr === 'cover_letter') {
            outputContent.textContent = data.cover_letter;
        } else if (actionStr === 'interview') {
            outputContent.textContent = data.interview_prep;
        }
        
    } catch(err) {
        alert('Server connection error. Please try again.');
    } finally {
        setLoading(false);
    }
}

btnOptimize.addEventListener('click', () => performAction('optimize'));
btnCoverLetter.addEventListener('click', () => performAction('cover_letter'));
btnInterview.addEventListener('click', () => performAction('interview'));

// Loading Helper
function setLoading(isLoading, text = "") {
    if (isLoading) {
        statusContainer.classList.remove('hidden');
        loadingText.textContent = text;
        [btnOptimize, btnCoverLetter, btnInterview].forEach(b => b.disabled = true);
    } else {
        statusContainer.classList.add('hidden');
        [btnOptimize, btnCoverLetter, btnInterview].forEach(b => b.disabled = false);
    }
}

// Result Actions
btnCopy.addEventListener('click', () => {
    navigator.clipboard.writeText(outputContent.textContent);
    alert('Copied to clipboard!');
});

btnDownloadDocx.addEventListener('click', async () => {
    const text = outputContent.textContent;
    if (!text) return;
    try {
        const res = await fetch(`${API_URL}/download/docx`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text })
        });
        if (!res.ok) throw new Error('Download failed');
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'generated_document.docx';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();
        
        localStorage.setItem('downloads_count', parseInt(localStorage.getItem('downloads_count') || '0') + 1);
        updateDashboard();
    } catch(err) {
        alert('Could not download file.');
    }
});

// Pricing
function openPricingModal() {
    pricingModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}
function closePricingModal() {
    pricingModal.classList.add('hidden');
    document.body.style.overflow = '';
}
closePricing.addEventListener('click', closePricingModal);
pricingModal.addEventListener('click', (e) => {
    if (e.target === pricingModal) {
        closePricingModal();
    }
});

document.querySelectorAll('.pay-inr, .pay-usd').forEach(btn => {
    btn.addEventListener('click', async (e) => {
        if (!token) {
            alert('Please login/signup first to upgrade your plan.');
            pricingModal.classList.add('hidden');
            openAuthModal();
            return;
        }

        const plan = e.target.getAttribute('data-plan');
        const currency = e.target.classList.contains('pay-inr') ? 'inr' : 'usd';
        
        try {
            const res = await fetch(`${PAY_URL}/${currency}`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ planId: plan })
            });
            const data = await res.json();
            if (data.success) {
                alert(data.message);
                localStorage.setItem('userPlan', plan);
                userPlan = plan;
                pricingModal.classList.add('hidden');
            } else {
                alert(data.error || 'Payment mocking failed');
            }
        } catch(err) {
            alert('Payment error');
        }
    });
});

init();
