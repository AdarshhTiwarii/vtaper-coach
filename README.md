# V-Taper 3.0 — AI Physique & Nutrition Platform

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
[![Java 21](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)](backend/)
[![Spring Boot 3.4](https://img.shields.io/badge/Spring%20Boot-3.4-6DB33F?logo=springboot&logoColor=white)](backend/)
[![PWA](https://img.shields.io/badge/Frontend-Offline--First%20PWA-0a7c5f)](frontend/)
[![License: MIT](https://img.shields.io/badge/Cost-100%25%20Free%20Stack-10b981)](#)

A **100% free, local-first V-Taper fitness & nutrition platform** combining a responsive, spring-animated **Netlify PWA** (`frontend/`) with a production-style **Java 21 + Spring Boot 3** companion REST API (`backend/`).

> Built for real daily personal use—and architected cleanly to showcase full-stack Java, REST API design, security, validation, Docker, CI, and modern PWA craftsmanship.

## Highlights

### Frontend PWA (`frontend/`) — Layout A (`Today · Workout · Food · Progress · Me`)
- **4 Live Switchable Themes:** *Mint Spring*, *Bold Obsidian*, *Warm Sage*, and *Frosted Glass* with spring physics, sliding active tab pill, confetti celebrations, haptics, and `prefers-reduced-motion` support.
- **Interactive AI Coach & 3 Personas:** Choose *Supportive Bro-Coach*, *Strict Science Coach*, or *Cute Habit Buddy*. Runs via Spring Boot backend, BYO free Gemini key, or smart offline fallback.
- **Photo Food Lens & Voice Logging:** Snap your plate (Gemini Vision) or speak/type meals (*"2 butter rotis, palak paneer and chai"*) using the built-in Web Speech API.
- **Regional Indian Food Packs:** Switch cleanly between *North*, *South*, *West*, *East*, and *Hostel/PG* high-protein presets with allergy-safe multi-select swaps and a *"What should I eat?"* leftover-macro dinner suggester.
- **Active Workout Mode:** Full-screen stopwatch focus view, **Gym vs Home** 1-tap toggle, superset tags & tempo cues, **PR flame detector**, **1-tap exercise swap**, **2-pose animated illustration stage** (no stick figures!), custom exercise creator, rest timer with chime & **brown noise** focus audio, and free **Spotify / YouTube playlist embeds**.
- **V-Taper Analytics:** Weekly Sunday Check-In, **Shoulder ÷ Waist Ratio Gauge**, weight + 7-day rolling average chart, waist trend, lift progression, **local Before/After Progress Photo Slider**, **16:8 Fasting timer**, supplement checklist, meal/water reminders, and `kg/cm ↔ lb/in` units toggle.
- **One-Tap Demo Mode:** Tap **Try demo data** on onboarding (or in **Me**) to explore 21 days of realistic logs and charts instantly.

### Backend API (`backend/`) — Java 21 & Spring Boot 3.4
- **Immutable Java `record` DTOs** with Jakarta Bean Validation & structured `@RestControllerAdvice` `ApiError` responses.
- **Server-side Gemini 2.5 Flash client** (`RestClient`) keeping `GEMINI_API_KEY` off the browser—with **sliding-window per-client rate limiting**.
- **7-Tab Google Sheets Sync contract** (`Profile`, `MealPlan`, `WorkoutPlan`, `DailyLog`, `SetLogs`, `Measurements`, `AIHistory`) + lazy client-side `.xlsx` export.
- **Stateless Spring Security**, HMAC-SHA256 **JWT service** (`JJWT`), **Swagger/OpenAPI UI** (`/swagger-ui.html`), **Actuator health**, **multi-stage Alpine Dockerfile**, **JUnit 5 + MockMvc tests**, and **GitHub Actions CI**.

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status & Gemini key readiness |
| `POST` | `/api/plans/generate` | Safe BMR, TDEE, V-Taper macro & split calculation |
| `POST` | `/api/coach/chat` | Persona-aware Gemini AI Coach chat (rate-limited) |
| `POST` | `/api/nutrition/parse` | Voice/text natural-language meal macro estimation |
| `POST` | `/api/lens/analyze` | Multimodal Vision plate photo calorie analysis |
| `POST` | `/api/sheets/sync` | Validate & sync 7-tab workbook to user's Drive Sheet |

## Quickstart

### Option 1: Docker Compose (Full Stack)
```bash
cp .env.example .env   # optional: add free GEMINI_API_KEY
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend Swagger UI: `http://localhost:8080/swagger-ui.html`

### Option 2: Netlify (Static PWA Only — Zero Backend Needed)
Deploy the `frontend/` folder directly to Netlify (`netlify.toml` included). Users get instant offline storage, 7-tab Excel export, and optional BYO free Gemini key in **Me**.

### Option 3: Local Backend Dev
```bash
cd backend
mvn test
mvn spring-boot:run
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the Mermaid diagram and Architecture Decision Records.
