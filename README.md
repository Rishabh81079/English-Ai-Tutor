# Rishabh AI English Speaking Coach — Gemini edition
Personal local web app. Node.js 22+ recommended; no npm dependencies.
1. Extract ZIP and open terminal in the project folder.
2. Create .env from .env.example (Windows CMD: `copy .env.example .env`; PowerShell: `Copy-Item .env.example .env`; macOS/Linux: `cp .env.example .env`).
3. Generate a Gemini API key at https://aistudio.google.com/apikey and replace your_key_here. Keep it private. GEMINI_MODEL is configurable if the default model is unavailable.
4. Run `npm start` and open http://localhost:3000 in Chrome or Edge.
5. Allow microphone access. Select a mode and start practice. Ctrl+C stops the server.

Browser speech recognition and synthesis handle voice; Gemini receives text and recent conversation. This is turn-by-turn, not Gemini Live or pronunciation scoring. Browser speech may be processed remotely. Progress stays in localStorage; clearing browser data removes it. Grammar exercises are AI-generated, not a vetted exhaustive textbook. API usage is subject to Google's quotas and billing. Server binds to localhost; public/mobile deployment needs additional security. Never publish .env.
