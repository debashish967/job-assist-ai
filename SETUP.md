# AI Job Assistant SaaS Setup Guide

Your full-stack application has been completely built. Since `Node.js` and `npm` are not currently in your system's `PATH`, follow these steps to run the application:

### Prerequisites
1. **Install Node.js**: If you haven't already, download and install Node.js from [nodejs.org](https://nodejs.org/). Make sure to check the box that says "Add to PATH" during installation.
2. **Restart Terminal/VS Code**: After installation, restart your terminal or code editor so it recognizes the `npm` and `node` commands.

### Setup Steps
1. Open this folder in your terminal: `c:\Users\susen\Desktop\JOB ASSIST AI`
2. Install the dependencies:
   ```bash
   npm install
   ```
3. Open the `.env.example` file, add your real Google Gemini API Key, and save it as `.env`.
   - Optionally update the `ADMIN_KEY` or `JWT_SECRET`.
4. Start the application:
   ```bash
   npm start
   ```
   *For development with auto-restart, use `npm run dev`.*
5. Open your browser and navigate to:
   [http://localhost:3000](http://localhost:3000)

### Testing the app
- You can register a free account.
- It will create a `database.sqlite` file automatically.
- Your free account allows 10 uses of AI endpoints before asking you to upgrade.
- The Admin dashboard is accessible at `/admin.html` and requires the `ADMIN_KEY` from your `.env` file.
