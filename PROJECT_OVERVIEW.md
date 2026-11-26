# Reddit Search Engine — Project Overview

## 1. What We Are Building

**Reddit Search Engine** is a full-stack information-retrieval application that ingests posts from Reddit communities, stores raw records durably in **PostgreSQL**, indexes analyzed documents into **Elasticsearch 8**, and serves relevance-ranked search and search-as-you-type autocomplete through a **Spring Boot 3** REST API and a **React 19 (Vite 8)** web interface.

Key goals of the system:
- **Live & offline-ready ingestion ($0 / zero-key default)**: Poll tracked subreddits via official Reddit OAuth2 when credentials are provided, **automatically fall back to the 100% free, unauthenticated Arctic Shift public Reddit archive API** (`arctic-shift.photon-reddit.com`) when OAuth credentials are unset, and ship with a bundled dataset (`sample-posts.json`) for fully offline environments.
- **Hybrid relevance ranking**: Combine lexical relevance (**BM25** across boosted `title^3` and `selftext` fields) with engagement (**`log2p(score)`**) and freshness (**Gaussian time decay** on `createdUtc`).
- **Dual-layer autocomplete**: Serve multi-word prefix matches over post titles via Elasticsearch's `search_as_you_type` field alongside popular historical user queries from a thread-safe in-memory prefix **Trie**.
- **Safe re-indexing**: Keep PostgreSQL as the immutable system of record and Elasticsearch as a derived index that can be dropped and rebuilt in one API call (`POST /api/admin/reindex`).

---

## 2. System Architecture

```mermaid
flowchart LR
    subgraph Sources["Data Sources"]
        R["Reddit OAuth2 API\n(/r/{sub}/new & /top)"]
        SEED["Bundled Seed JSON\n(sample-posts.json)"]
    end

    subgraph Backend["Spring Boot 3.3 Backend (:8080)"]
        AUTH["RedditAuthService\n+ RedditApiClient\n(rate-limit + retry)"]
        SCHED["IngestionScheduler\n& IngestionService"]
        PG_REPO["RedditPostRepository\n(ON CONFLICT DO UPDATE)"]
        IDX["ElasticsearchIndexer\n+ PostDocumentMapper"]
        SEARCH["SearchService\n(BM25 × log2p × gauss)"]
        TRIE["QueryTrie\n(in-memory prefix tree)"]
        API["REST Controllers\n+ GlobalExceptionHandler\n+ AdminKeyInterceptor"]
    end

    subgraph Stores["Data Stores (Docker Compose)"]
        PG[("PostgreSQL 15\nreddit_posts table\n(System of Record)")]
        ES[("Elasticsearch 8.13.4\nreddit_posts index\n(Derived Search Index)")]
    end

    FE["React 19 + Vite 8 UI\n(:5173 dev / :3000 Docker)"]

    R --> AUTH --> SCHED
    SEED --> SCHED
    SCHED --> PG_REPO --> PG
    SCHED --> IDX --> ES
    PG -. "POST /api/admin/reindex" .-> IDX
    ES --> SEARCH
    TRIE <--> SEARCH
    SEARCH --> API
    PG_REPO --> API
    FE <--> API
```

### Why Both PostgreSQL and Elasticsearch?
- **PostgreSQL (System of Record)**: Stores every field returned by Reddit (`url`, `ingested_at`, full `selftext`, raw scores) using an idempotent `INSERT ... ON CONFLICT (id) DO UPDATE` upsert. Re-polling a post updates its `score` and `num_comments` without creating duplicates.
- **Elasticsearch (Disposable Search Index)**: Optimized purely for inverted-index text retrieval, n-gram prefix matching, and function-score math. Whenever analyzers, field boosts, or mappings evolve, `POST /api/admin/reindex` rebuilds the entire index directly from PostgreSQL without re-fetching anything from Reddit.

---

## 3. Tech Stack

| Layer | Technology | Version / Details |
|---|---|---|
| Backend Language & Runtime | Java | 17 LTS |
| Backend Framework | Spring Boot | 3.3.1 (Web, Data JPA, Data Elasticsearch, Validation) |
| Primary Database | PostgreSQL | 15 (`postgres:15-alpine`) |
| Search Engine | Elasticsearch | 8.13.4 (aligned with `elasticsearch-java` 8.13.4 client) |
| HTTP Client | Spring `RestClient` | Synchronous OAuth2 token caching, `after` pagination, 429/5xx backoff |
| API Documentation | springdoc-openapi | 2.5.0 (Swagger UI at `/swagger-ui/index.html`) |
| Frontend | React + Vite | React 19.2, Vite 8.1, `oxlint` static analysis |
| Testing | JUnit 5, Testcontainers, Vitest | Unit, `@WebMvcTest`, real PG+ES Testcontainers, Vitest + Testing Library |
| Containerization | Docker & Docker Compose | Multi-stage Dockerfiles for backend (Temurin 17) & frontend (Nginx 1.27) |

---

## 4. Data Model

### 4.1 PostgreSQL Table: `reddit_posts`
Defined in [RedditPost.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/model/RedditPost.java) and [RedditPostRepository.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/repository/RedditPostRepository.java):

| Column | Type | Notes |
|---|---|---|
| `id` | `VARCHAR` (PK) | Reddit fullname, e.g. `t3_abc123` |
| `subreddit` | `VARCHAR` | Normalized lowercase subreddit name (e.g. `programming`) |
| `title` | `TEXT` | Submission title |
| `selftext` | `TEXT` | Markdown/plain body (empty for link posts) |
| `author` | `VARCHAR` | Reddit username |
| `url` | `TEXT` | External target URL for link posts |
| `permalink` | `TEXT` | Full `https://www.reddit.com/r/...` permalink |
| `score` | `INTEGER` | Net upvotes |
| `num_comments` | `INTEGER` | Total comment count |
| `created_utc` | `TIMESTAMPTZ` | Original submission timestamp |
| `ingested_at` | `TIMESTAMPTZ` | Most recent ingestion/upsert timestamp |

### 4.2 Elasticsearch Index: `reddit_posts`
Defined in [RedditPostDocument.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/model/RedditPostDocument.java):

- `id` (`keyword`) — document ID matching PostgreSQL PK
- `subreddit` (`keyword`) — exact-match single & multi-subreddit `terms` filtering
- `title` (`text`, `english` analyzer) + `title.suggest` (`search_as_you_type` generating `_2gram`, `_3gram`, and `_index_prefix` subfields)
- `selftext` (`text`, `english` analyzer)
- `author` (`keyword`), `permalink` (`keyword`)
- `score` (`integer`), `numComments` (`integer`), `createdUtc` (`date`) — used in `function_score` ranking and explicit sorting

---

## 5. Relevance Ranking & Autocomplete Design

### 5.1 Hybrid Ranking Formula
Implemented in [SearchService.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/search/SearchService.java):

$$\text{final\_score} = \text{BM25}(\text{title}^3, \text{selftext}) \times \log_{10}(2 + \text{score}) \times \text{gauss}(\text{createdUtc}; \text{origin}=\text{now}, \text{offset}=1\text{d}, \text{scale}=7\text{d}, \text{decay}=0.5)$$

- **Why `log2p` (`log10(2 + score)`) instead of `log1p`?** Under `Multiply` boost mode, `log1p(0) = log10(1) = 0`, which wipes out the entire BM25 text score of brand-new posts from `/new` that still have `0` upvotes. Using `log2p` yields `~0.301` at `score = 0`, `1.0` at `score = 8`, `2.0` at `score = 98`, and `3.0` at `score = 998` — preserving lexical matches on fresh posts while still rewarding community-vetted posts.
- **Recency decay**: Posts under 24 hours old suffer zero age penalty (`offset = 1d`); older posts decay smoothly along a Gaussian curve (`decay = 0.5` at `7d` past the offset).

### 5.2 Dual Autocomplete
1. **Document Title Suggestions (`GET /api/autocomplete?prefix=`)**: Runs an Elasticsearch `bool_prefix` `multi_match` query across `title.suggest`, `title.suggest._2gram`, and `title.suggest._3gram`, returning up to 10 distinct matching post titles.
2. **Popular Search Queries (`GET /api/autocomplete/queries?prefix=`)**: Backed by [QueryTrie.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/search/QueryTrie.java), a thread-safe `ReadWriteLock` + `LongAdder` prefix tree that records normalized user queries and ranks prefix completions by descending search frequency.

---

## 6. REST API Summary

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/search?q=&subreddit=&sortBy=&page=&size=` | Full-text search (`subreddit` repeatable for multi-select; `sortBy`: `relevance`, `top`, `newest`) |
| `GET` | `/api/autocomplete?prefix=` | Search-as-you-type post title suggestions |
| `GET` | `/api/autocomplete/queries?prefix=` | Popular historical search queries from the in-memory Trie |
| `GET` | `/api/posts/{id}` | Full post record from PostgreSQL (`404` if unknown) |
| `GET` | `/api/subreddits` | Normalized list of tracked subreddits |
| `GET` | `/api/status` | Operational counts (`postgresPostCount`, `elasticsearchDocCount`, `redditApiConfigured`) |
| `POST` | `/api/admin/ingest/{subreddit}?limit=25` | Pull & index latest posts from `/r/{subreddit}/new` |
| `POST` | `/api/admin/backfill/{subreddit}?t=day&limit=50` | Backfill top posts from `/r/{subreddit}/top?t=hour\|day\|week\|month\|year\|all` |
| `POST` | `/api/admin/seed` | Load the 16 bundled sample posts into Postgres & Elasticsearch |
| `POST` | `/api/admin/reindex` | Rebuild the Elasticsearch index from PostgreSQL |

- **Admin security**: When `ADMIN_API_KEY` (`app.admin.api-key`) is set, `/api/admin/**` requires header `X-Admin-Key: <key>` (compared in constant time via `MessageDigest.isEqual`).
- **Error contract**: Every error returns `{ "timestamp", "status", "error", "message", "path" }` via [GlobalExceptionHandler.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/web/GlobalExceptionHandler.java).

---

## 7. Reddit API Policy Note & Offline Sample Mode

Since late 2025, Reddit's **Responsible Builder Policy** requires explicit pre-approval for new Data API applications before OAuth tokens are issued. To ensure the project works out of the box without credentials:
1. When `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET` are unset, `IngestionScheduler` logs a single startup notice and skips polling instead of throwing errors every 5 minutes.
2. On startup (`SEED_IF_EMPTY=true`), [SeedDataService.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/ingestion/SeedDataService.java) automatically loads 16 curated posts across `r/programming`, `r/java`, `r/springboot`, and `r/elasticsearch` when the index is empty.
3. The React UI also exposes one-click **Load sample data** and **Rebuild search index** actions in both the onboarding card and the Admin sidebar.
