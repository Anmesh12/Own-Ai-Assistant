# Ada - Autonomous Multimodal AI Agent

Ada is a multimodal AI agent powered by Google Gemini Live that can:
- **Hear & Speak**: Bidirectional voice conversation with real-time waveform visualizers and microphone input selection.
- **See**: Live screen sharing (`getDisplayMedia`) and camera streaming (`getUserMedia`) to understand your digital workspace.
- **Act & Browse**: Autonomous Playwright browser agent that can navigate websites, search and play YouTube videos, click buttons, fill forms, and take screenshots.
- **Remember**: Lifelong vector and semantic memory that persists across voice sessions and computer restarts.

---

## Quick Start on Your Computer

### Option A: One-Click Launcher (Easiest)

#### On Windows:
Double-click `start.bat`.

#### On macOS / Linux:
Open your terminal in this folder and run:
```bash
./start.sh
```
*(or run: `node setup.js`)*

The setup script will automatically:
1. Verify Node.js (version 18+ required).
2. Prompt you to enter your **Gemini API Key** and save it to `.env`.
3. Install npm dependencies (`npm install`).
4. Download Playwright's Chromium browser for website automation (`npx playwright install chromium`).
5. Launch the application on `http://localhost:3000` and open your default browser.

---

### Option B: Manual Setup (Terminal)

If you prefer running terminal commands manually:

1. **Clone or copy this folder to your computer.**
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Install Playwright Chromium:**
   ```bash
   npx playwright install chromium
   ```
4. **Configure your API Key:**
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Open `.env` in any text editor and paste your Gemini API key:
   ```env
   GEMINI_API_KEY="your-actual-gemini-api-key"
   PORT=3000
   ```
   > You can get a free Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey).

5. **Start Ada:**
   ```bash
   npm run dev
   ```
6. **Open in Browser:**
   Visit [http://localhost:3000](http://localhost:3000) in Chrome, Edge, or Brave.

---

## System Requirements

- **Operating System**: Windows 10/11, macOS 11+, or modern Linux (Ubuntu, Debian, Fedora, Arch).
- **Node.js**: Version 18.0.0 or higher ([Download Node.js](https://nodejs.org/)).
- **Web Browser**: Google Chrome, Microsoft Edge, or Chromium-based browsers (recommended for full Web Audio, Screen Capture, and Camera permissions).

---

## Using Ada on Your Computer

1. **Voice Conversation**: Click the center button to connect to Ada. Grant microphone permission when prompted.
2. **Microphone Settings**: Click **Settings** in the top header to select which microphone input device you want to use.
3. **Screen Sharing**: Click **Screen** in the header to share your desktop or browser tab with Ada.
4. **Camera Vision**: Click **Camera** in the header to let Ada inspect objects in your room.
5. **Autonomous Browser**: Ask Ada to browse the web (e.g. *"Ada, search and play Believer on YouTube"* or *"Ada, open google.com and search latest tech news"*).
6. **Memory Vault**: Click **Memory** in the header to inspect, search, add, or delete memories Ada has learned about you.
