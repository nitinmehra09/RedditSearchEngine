# Reddit Search Engine

A full-stack search engine that ingests Reddit posts (live via OAuth2 or offline via bundled sample data), persists raw records in **PostgreSQL 15**, indexes them into **Elasticsearch 8.13.4**, and serves hybrid BM25 + engagement + recency search and dual-layer autocomplete through a **Spring Boot 3.3** API and **React 19 (Vite 8)** web UI.

## Project Documentation

- **[PROJECT_OVERVIEW.md](file:///d:/github/RedditSearchEngine/PROJECT_OVERVIEW.md)** — Architecture, data models, hybrid ranking formula, dual autocomplete design, and full REST API reference.
- **[BUILD_PHASES.md](file:///d:/github/RedditSearchEngine/BUILD_PHASES.md)** — Phase-by-phase breakdown (Phases 1–9 + Phase 10 scaling roadmap) and key engineering decisions.
- **[PROJECT_STATUS.md](file:///d:/github/RedditSearchEngine/PROJECT_STATUS.md)** — Completion checklist across all phases, bug fixes applied, and the complete backend + frontend test case matrix.
- **[reddit-search-engine-spec.md](file:///d:/github/RedditSearchEngine/reddit-search-engine-spec.md)** — Original system specification.

---

## Quickstart (Zero Reddit Credentials Required)

> **100% Free Live Reddit Ingestion (Zero API Keys Required)**: Since late 2025, Reddit's *Responsible Builder Policy* requires pre-approval for new OAuth apps. When `REDDIT_*` credentials are left blank, the backend **automatically fetches real Reddit posts for free** via the open **Arctic Shift** public archive API (`https://arctic-shift.photon-reddit.com/api/posts/search`) — no API key, no credit card, and no approval needed. (Offline bundled sample data is also built in via `POST /api/admin/seed`.)

### Option A — Local Dev (Docker Infra + Local Backend & Frontend)

1. **Start PostgreSQL 15 & Elasticsearch 8.13.4**:
   ```bash
   docker compose up -d
   ```
2. **Run the Spring Boot backend** (port `8080`, Swagger UI at `http://localhost:8080/swagger-ui/index.html`):
   ```bash
   cd backend
   mvn spring-boot:run
   ```
3. **Run the React frontend** (port `5173`):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open **`http://localhost:5173`**.

### Option B — Full Containerized Stack (Infra + Backend + Nginx Frontend + Kibana)

```bash
cp .env.example .env   # optional: customize settings or add Reddit credentials
docker compose --profile app up -d --build
```
- **Web UI**: `http://localhost:3000`
- **Backend API / Swagger**: `http://localhost:8080/swagger-ui/index.html`
- **Kibana**: `http://localhost:5601`

---

## Enabling Live Reddit Ingestion (Optional)

Once you have an approved Reddit **script** app from `https://www.reddit.com/prefs/apps`, set the following environment variables (or add them to `.env`):

### PowerShell
```powershell
$env:REDDIT_CLIENT_ID="YOUR_CLIENT_ID"
$env:REDDIT_CLIENT_SECRET="YOUR_CLIENT_SECRET"
$env:REDDIT_USERNAME="YOUR_REDDIT_USERNAME"
$env:REDDIT_PASSWORD="YOUR_REDDIT_PASSWORD"
$env:REDDIT_USER_AGENT="RedditSearchEngine/0.1 by YOUR_REDDIT_USERNAME"
$env:REDDIT_TRACKED_SUBREDDITS="programming,java,springboot,elasticsearch"
# Optional: protect /api/admin/** with an X-Admin-Key header
$env:ADMIN_API_KEY="change-me"
```

---

## Running Tests & Static Checks

```bash
# Backend unit, @WebMvcTest, and Testcontainers (Postgres 15 + Elasticsearch 8.13.4) integration tests
cd backend && mvn test

# Frontend lint, production build, and Vitest component/integration tests
cd frontend && npm run lint && npm run build && npm test
```

---

## REST API Overview

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/search?q=&subreddit=&sortBy=&page=&size=` | Full-text search (`subreddit` repeatable; `sortBy`: `relevance`, `top`, `newest`) |
| `GET` | `/api/autocomplete?prefix=` | Post title autocomplete (`search_as_you_type`) |
| `GET` | `/api/autocomplete/queries?prefix=` | Popular historical search queries (in-memory prefix Trie) |
| `GET` | `/api/posts/{id}` | Single post details from PostgreSQL |
| `GET` | `/api/subreddits` | Configured tracked subreddits |
| `GET` | `/api/status` | Postgres & Elasticsearch counts + Reddit credential status |
| `POST` | `/api/admin/ingest/{subreddit}?limit=25` | Pull & index newest posts from `/r/{subreddit}/new` |
| `POST` | `/api/admin/backfill/{subreddit}?t=day&limit=50` | Backfill top posts from `/r/{subreddit}/top` |
| `POST` | `/api/admin/seed` | Load bundled sample dataset |
| `POST` | `/api/admin/reindex` | Rebuild Elasticsearch index from PostgreSQL |
