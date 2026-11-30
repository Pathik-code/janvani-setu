# JanVani Setu — जनवाणी सेतु (Round 2 Web Prototype)

**JanVani Setu** is a mobile-first, voice-led citizen & forms copilot for rural India. Citizens speak their problem in **Hindi, Bhojpuri, Maithili, Odia, Tamil, or Kannada**, and the app matches the welfare scheme (**PM-KISAN**, **Crop Insurance Claim**, or **MGNREGA Job Card**), fills either a **paper form** or **online mock portal**, reads every field back aloud, and dispatches a confirmation summary.

---

## 1. One-Command Docker Startup (No `.env` or API Keys Needed)

```bash
docker compose up --build
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.  
The app boots immediately in **Demo Mode** without any `.env` file or secret keys.

---

## 2. Local Development

```bash
npm install
npm run dev
```

- Frontend dev server: `http://localhost:5173` (proxies `/api` → `http://localhost:3001`)
- Run typecheck & tests:
  ```bash
  npm run typecheck
  npm test
  npm run build
  ```

---

## 3. Switching AI Models & Voice Modes In-App

Open **Settings (⚙)** in the top-right corner:
- **Voice Input Mode:**
  - **Wispr Flow:** Tapping the big voice button focuses the dictation box so the Wispr Flow bubble types directly into it.
  - **Browser Mic:** Uses the Web Speech API (`hi-IN`, `or-IN`, `ta-IN`, `kn-IN`) with an 8-second silence timeout.
- **AI Provider & Model (`/api/ai`):**
  - Switch between **Auto**, **Demo Mode (Offline)**, **Google Gemini**, **ChatGPT (OpenAI)**, and **Claude (Anthropic)** plus specific model names.
  - All API keys stay strictly on the server (see `.env.example`). If a selected provider has no key configured, `/api/ai` shows a `"key not set"` notice and falls back safely to Demo Mode.

---

## 4. Pre-recorded Audio Support (`/audio/{lang}/{key}.mp3`)

Fixed prompts automatically check for `/audio/{lang}/{key}.mp3` (see `public/audio/README.md`) and seamlessly fall back to `speechSynthesis` (`hi-IN` fallback + on-screen text when a regional voice isn't installed).

---

## 5. Built-In Acceptance Tests

On **Step 2**, tap either built-in sample button (or speak them):
1. `"Mera naam Ramesh hai, Diripar gaon se. Baarish se dhai katha mein dhaan kharab ho gaya."` → Online route → Crop Insurance, extracts `Ramesh`, `Diripar`, `2.5 katha`, and asks for **district**.
2. `"Hamra dihadi ke kaam chahi."` → Bhojpuri → Daily-wage work (**MGNREGA**), replies in Bhojpuri, and asks for **name** and **village**.
