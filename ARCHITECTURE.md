# Architecture & Design Decisions

V-Taper 3.0 is built to be **100% free to run**, **instant offline at the gym**, and **cleanly engineered** across a decoupled PWA frontend and Java 21 / Spring Boot 3 backend.

## System Overview

```mermaid
flowchart LR
    U["User Phone / Browser"] --> PWA["Netlify Static PWA (frontend/)"]
    PWA --> IDB[("IndexedDB (Offline-first Cache)")]
    PWA --> SW["Service Worker (Stale-While-Revalidate)"]
    PWA -->|Optional Free API| SB["Spring Boot 3 API (backend/)"]
    PWA -->|Optional BYO Key| GEM["Gemini 2.5 Flash (Free Tier)"]
    SB --> RL["Sliding-Window Rate Limiter"]
    SB --> GEM
    SB --> GS["Google Sheets API v4 (User's Drive)"]
    PWA --> XLSX["Lazy SheetJS (.xlsx 7-tab Export)"]
```

## Key Architecture Decision Records (ADRs)

### ADR-01: Local-First IndexedDB + Free Personal Google Sheets Sync
- **Context:** Cloud databases cost money and add privacy friction for personal health logs shared with friends/family.
- **Decision:** Keep IndexedDB as the fast source of truth for instant offline logging, paired with an optional **7-tab Google Sheet** stored inside the *user's own Google Drive* (`Profile`, `MealPlan`, `WorkoutPlan`, `DailyLog`, `SetLogs`, `Measurements`, `AIHistory`) plus 1-tap `.xlsx` export.
- **Trade-off:** Zero server DB costs and full user data ownership; multi-device sync requires manual/OAuth trigger.

### ADR-02: Hybrid AI Coach & Photo Food Lens
- **Context:** Shipping an API key inside browser JS exposes it publicly.
- **Decision:** Route AI chat, natural-language meal parsing, and Vision Food Lens through the Spring Boot backend (`GEMINI_API_KEY` stays in server `.env`, protected by `RateLimitService`). Friends using the static Netlify app without a backend can optionally supply their own free Google AI Studio key stored locally in their browser—or use the deterministic offline fallback.

### ADR-03: Zero-Cost Music Integration
- **Context:** Native Apple Music web playback requires a paid developer program (\$99/yr), and Google blocks full YouTube Music account login inside cross-origin iframes.
- **Decision:** Combine official **Spotify Playlist embeds**, **public YouTube Mix embeds** (zero login), native app deep links (background audio works natively while logging sets), and a built-in Web Audio API **chime + brown noise** focus generator.

### ADR-04: Stateless Security & Validation
- **Decision:** Use immutable Java 21 `record` DTOs with Jakarta Bean Validation, a `@RestControllerAdvice` global exception handler returning structured `ApiError` JSON, stateless Spring Security, HMAC-SHA256 JWT issuance (`JJWT`), and OpenAPI/Swagger documentation.
