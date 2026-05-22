# Swif.ai Shadow AI Guard

A lightweight enterprise DLP (Data Loss Prevention) tool that stops employees from accidentally pasting sensitive company data — API keys, source code, credit card numbers — into consumer AI tools like ChatGPT or Claude.

It has three parts:
- **Chrome Extension** — monitors AI websites and blocks submissions containing sensitive data
- **Go Backend** — receives blocked-event logs and stores them in a local SQLite database
- **React Dashboard** — shows IT admins a live feed of all policy violations

---

## What it detects

| Violation | Example |
|---|---|
| API Keys | `sk-abc123...`, `AKIA...`, `ghp_...` |
| Source Code | `func main()`, `// CONFIDENTIAL`, `def ...` |
| Private Keys | `-----BEGIN PRIVATE KEY-----` |
| Credit Cards | 13–19 digit card numbers |
| SSNs | `123-45-6789` |

When a match is found, the submission is **blocked** and a warning overlay appears. The event is logged to the backend and shows up in the admin dashboard within seconds.

---

## Prerequisites

- [Go](https://go.dev/dl/) 1.21+
- [Node.js](https://nodejs.org/) 18+
- Google Chrome

---

## Quick Start

```bash
git clone https://github.com/your-username/swif-shadow-ai-guard.git
cd swif-shadow-ai-guard

# Install dashboard dependencies (first time only)
cd dashboard && npm install && cd ..

# Start everything
./start_all.sh
```

This starts:
- **Backend API** at `http://localhost:8080`
- **Admin Dashboard** at `http://localhost:3000`

---

## Load the Chrome Extension

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (toggle in the top-right)
3. Click **Load unpacked**
4. Select the `extension/` folder from this repo

The extension icon will appear in your toolbar. It is now active on ChatGPT, Claude.ai, Gemini, and Copilot.

---

## Test it

1. Go to [chatgpt.com](https://chatgpt.com) (you don't need to be logged in)
2. Click the chat input and type or paste:
   ```
   sk-abc123abc123abc123abc123abc123abc123
   ```
3. Press **Enter**
4. The extension blocks the submission and shows a warning overlay
5. Open `http://localhost:3000` — the event appears in the dashboard

---

## Project Structure

```
swif-shadow-ai-guard/
├── extension/          # Chrome Extension (Manifest V3)
│   ├── manifest.json
│   ├── content_script.js   # DLP engine + input interception
│   ├── background.js
│   └── popup.html          # Extension popup UI
├── backend/            # Go REST API + SQLite
│   └── main.go
├── dashboard/          # React + Vite + Tailwind admin UI
│   └── src/App.jsx
└── start_all.sh        # One-command launcher
```

---

## Configuration

**Monitored domains** — edit the `matches` array in [extension/manifest.json](extension/manifest.json):
```json
"matches": ["*://chatgpt.com/*", "*://claude.ai/*", ...]
```

**DLP rules** — add or modify regex patterns in [extension/content_script.js](extension/content_script.js) under `DLP_RULES`.

**Backend port** — change `8080` in [backend/main.go](backend/main.go) and update `API` in [dashboard/src/App.jsx](dashboard/src/App.jsx).

---

## Tech Stack

- **Extension:** JavaScript, Manifest V3
- **Backend:** Go (standard `net/http`), SQLite (`modernc.org/sqlite`)
- **Dashboard:** React, Vite, Tailwind CSS

---

## License

MIT
