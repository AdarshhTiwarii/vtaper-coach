# V-Taper 3.0 — AI Physique & Nutrition Platform

[![Live App](https://img.shields.io/badge/Live%20App-Netlify-00C7B7?logo=netlify&logoColor=white)](https://vtaperapp.netlify.app)
[![Live API](https://img.shields.io/badge/Live%20API-Swagger%20UI-85EA2D?logo=swagger&logoColor=111)](https://vtaper-coach-api.onrender.com/swagger-ui.html)
[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
[![Java 21](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)](backend/)
[![Spring Boot 3.4](https://img.shields.io/badge/Spring%20Boot-3.4-6DB33F?logo=springboot&logoColor=white)](backend/)
[![Gemini AI](https://img.shields.io/badge/AI-Gemini%203.5%20Flash--Lite%20%2B%204%20Hydrogen-4285F4?logo=googlegemini&logoColor=white)](https://aistudio.google.com/apikey)
[![Cost](https://img.shields.io/badge/Stack-100%25%20Free-10b981)](#)

**Live App:** [https://vtaperapp.netlify.app](https://vtaperapp.netlify.app) · **Live API (Swagger UI):** [https://vtaper-coach-api.onrender.com/swagger-ui.html](https://vtaper-coach-api.onrender.com/swagger-ui.html)

A **100% free, local-first V-Taper fitness & nutrition platform** combining a responsive, spring-animated **Netlify PWA** (`frontend/`) with a production-style **Java 21 + Spring Boot 3.4** companion REST API (`backend/`).

> Built for real daily personal use—and architected cleanly to showcase full-stack Java, REST API design, security, validation, Docker, Render Blueprint deployment, CI testing, and modern offline-first PWA craftsmanship.

## Highlights

### Frontend PWA (`frontend/`) — Responsive Sidebar + Mobile Tab Bar
- **Real-World Onboarding (Google Login + Grind Q&A):** Start with 1-tap **Continue with Google** (or **Skip login**) followed by a quick on-screen **Grind Q&A** (workout duration, joint pain, sleep, shift/food notes) that tailors your plan before entering the main app—and auto-saves a 7-tab Sheet directly inside your Google Drive (`drive.file` scope).
- **4 Live Switchable Themes:** *Mint Spring*, *Bold Obsidian*, *Warm Sage*, and *Frosted Glass* with spring physics, sliding active tab pill, confetti celebrations, haptics, and `prefers-reduced-motion` support.
- **Full AI Grill-to-Plan Coach:** 3 personas (*Supportive Bro-Coach*, *Strict Science Coach*, *Cute Habit Buddy*). Runs fast via **Gemini 3.5 Flash-Lite** with automatic fallback to **Gemini 4 Hydrogen (`thinkingLevel: LOW`)** on HTTP `503`/`429`/`404`—plus offline smart coach. Preview & apply updated **macro targets, weekly workout split, and regional meal plan**, with 1-tap **Undo AI plan** safety!
- **Photo Food Lens & Voice Logging:** Snap your plate (compressed Vision upload + editable review-before-log) or speak/type meals (*"2 butter rotis, palak paneer and chai"*) using the Web Speech API.
- **Regional Indian Food Packs:** Switch cleanly between *North*, *South*, *West*, *East*, and *PG / No-Cook* high-protein presets with allergy-safe multi-select swaps and a *"What should I eat?"* leftover-macro dinner suggester.
- **Active Workout Mode & Real-Human Demos:** Full-screen focus view, **Gym vs Home** toggle, superset tags & tempo cues, **PR flame detector**, **1-tap exercise swap**, **14 public-domain 2-frame Start/Peak photo demos** ([`free-exercise-db`](https://github.com/yuhonas/free-exercise-db), Unlicense — bundled offline in `assets/demos/`), rest timer with chime & **brown noise** focus audio, and free **Spotify / YouTube Music / YouTube** embeds.
- **Real Google Sheets OAuth Sync (`drive.file`):** Direct browser-side **Google Identity Services OAuth + Sheets API v4** creates and updates all **7 tabs** in the user's own Google Drive (zero billing, least-privilege scope), plus instant lazy-loaded `.xlsx` export and JSON backup.
- **Network-First App Shell:** Service worker (`sw.js`) serves HTML/CSS/JS **network-first** so Netlify deploys appear immediately while keeping all assets & logs working offline via IndexedDB.

### Backend API (`backend/`) — Java 21 & Spring Boot 3.4
- **Immutable Java `record` DTOs** with Jakarta Bean Validation & structured `@RestControllerAdvice` `ApiError` responses.
- **Server-side Gemini client with auto-fallback** (`RestClient`, `x-goog-api-key` header, `gemini-3.5-flash-lite` default + `gemini-4-hydrogen` `LOW` thinking fallback) keeping `GEMINI_API_KEY` off the browser—protected by a **proxy-aware sliding-window per-client rate limiter** (`X-Forwarded-For` + `forward-headers-strategy: native`).
- **One-Click Free Render Deployment:** Root [`render.yaml`](render.yaml) Blueprint builds `backend/Dockerfile` (`${PORT:-8080}` health check), configures `/api/health`, auto-generates `JWT_SECRET`, and redirects `/` → **`/swagger-ui.html`**.
- **Stateless Spring Security**, HMAC-SHA256 **JWT service** (`JJWT`), **Actuator health**, **multi-stage Alpine Dockerfile**, **13 JUnit 5 + MockMvc + full `@SpringBootTest` tests**, and **GitHub Actions CI**.

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | Redirects to interactive Swagger UI (`/swagger-ui.html`) |
| `GET` | `/api/health` | Service status & Gemini key readiness |
| `POST` | `/api/plans/generate` | Safe BMR, TDEE, V-Taper macro & split calculation |
| `POST` | `/api/coach/chat` | Persona-aware Gemini AI Coach chat (rate-limited) |
| `POST` | `/api/nutrition/parse` | Voice/text natural-language meal macro estimation |
| `POST` | `/api/lens/analyze` | Multimodal Vision plate photo calorie analysis |
| `POST` | `/api/sheets/sync` | Validate & sync 7-tab workbook to user's Drive Sheet |

## Quickstart

### Option 1: Netlify PWA (Zero Backend Needed)
Deploy the `frontend/` folder directly to Netlify (`netlify.toml` included). Users get offline IndexedDB storage, 7-tab `.xlsx` export, optional **free Google Sheets OAuth sync**, and optional BYO **free Google AI Studio Gemini key** (`AQ.…` or `AIza…`) in **Me**.

### Option 2: Deploy Free Spring Boot Backend (Render Blueprint)
1. In [Render](https://dashboard.render.com), click **New → Blueprint** and select your forked `vtaper-coach` repo (`render.yaml` is auto-detected).
2. Enter your free `GEMINI_API_KEY` from [aistudio.google.com/apikey](https://aistudio.google.com/apikey) when prompted (`plan: free`).
3. Once live, copy your `https://<service>.onrender.com` URL into V-Taper **Me → AI Coach & Gemini API → Spring Boot URL** — friends can now chat without creating their own API key!
4. Share `https://<service>.onrender.com/swagger-ui.html` on your resume for live API testing.

### Option 3: Docker Compose / Local Dev
```bash
cp .env.example .env   # optional: add free GEMINI_API_KEY
docker compose up --build
```
Or run tests and start the API locally:
```bash
cd backend
mvn test               # 12/12 JUnit 5 + MockMvc tests
mvn spring-boot:run
```

## Architecture
See [ARCHITECTURE.md](ARCHITECTURE.md) for the Mermaid system diagram and Architecture Decision Records.
