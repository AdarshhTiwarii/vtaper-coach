# Architecture & Design Decisions

V-Taper 3.0 is built to be **100% free to run**, **instant offline at the gym**, and **cleanly engineered** across a decoupled Netlify PWA (`frontend/`) and Java 21 / Spring Boot 3.4 backend (`backend/`).

## System Overview

```mermaid
flowchart LR
    U["User Phone / Laptop"] --> PWA["Netlify Static PWA (frontend/)"]
    PWA --> IDB[("IndexedDB (Offline-first)")]
    PWA --> SW["Service Worker (Network-first shell, Cache-first media)"]
    PWA -->|Optional Free API| SB["Spring Boot 3.4 API (Render / Docker)"]
    PWA -->|Optional BYO Key| GEM["Gemini 4 Hydrogen / 3.5 Flash-Lite"]
    PWA -->|Optional Free OAuth| GS["Google Sheets API v4 (drive.file)"]
    SB --> RL["Proxy-Aware Sliding-Window Rate Limiter"]
    SB --> GEM
    SB --> GS
    PWA --> XLSX["Lazy SheetJS (.xlsx 7-tab Export)"]
```

## Key Architecture Decision Records (ADRs)

### ADR-01: Local-First IndexedDB + Least-Privilege Google Sheets OAuth
- **Context:** Cloud databases add cost and privacy friction for personal health logs shared with friends/family.
- **Decision:** Keep IndexedDB as the instant offline source of truth, paired with **direct browser Google Identity Services OAuth** (`drive.file` scope only — V-Taper can only touch the Sheet it created) writing the **7-tab workbook** (`Profile`, `MealPlan`, `WorkoutPlan`, `DailyLog`, `SetLogs`, `Measurements`, `AIHistory`), plus instant 1-tap `.xlsx` export and JSON backup.
- **Trade-off:** Zero server DB costs and full user data ownership; multi-device sync runs on user trigger.

### ADR-02: Hybrid AI Coach with Validated Grill-to-Plan Schema
- **Context:** Shipping a shared API key in client JS exposes it publicly, and unvalidated LLM JSON can break workout/meal rendering.
- **Decision:** Route AI chat, meal parsing, and Vision Food Lens through the Spring Boot backend (`x-goog-api-key` header, `GEMINI_API_KEY` kept in server env, protected by `RateLimitService` using `X-Forwarded-For` behind proxies). Users without a backend can supply a personal free AI Studio key locally (`AQ.…` or `AIza…`). Proposed `<vtaper_plan>` blocks are **strictly validated** against the catalog IDs (`VT_EXERCISES`, `VT_FOODS`) before previewing **Apply Full Plan** / **Targets only** with automatic `S.prevPlan` undo backup.

### ADR-03: Network-First PWA App Shell + Offline Public-Domain Demos
- **Context:** Stale-while-revalidate kept returning old JS/CSS after Netlify pushes, and external GIF APIs rate-limited/failed offline.
- **Decision:** Serve `index.html`, CSS, JS, and `manifest.json` **network-first** (falling back to cache offline) with `updateViaCache: "none"` and `no-cache` Netlify headers; keep **28 public-domain 2-frame WebP photos** (`yuhonas/free-exercise-db`, Unlicense) cache-first in `sw.js` so all 14 exercise demos animate cleanly offline.

### ADR-04: Zero-Cost Music & Stateless Backend Security
- **Decision:** Pair official **Spotify embeds**, **public single-video YouTube embeds** (`v=` prioritized over radio mixes), native app deep links, and Web Audio **chime + brown noise**. On the backend, use immutable Java 21 `record` DTOs, Jakarta Bean Validation, `@RestControllerAdvice` `ApiError` JSON, stateless Spring Security, HMAC-SHA256 JWT (`JJWT`), Swagger UI redirect from `/`, and one-click `render.yaml` Blueprint.
