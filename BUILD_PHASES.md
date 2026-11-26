# Reddit Search Engine — Build Phases & Engineering Roadmap

This document breaks down how the project is structured across **9 core build phases** (matching and extending [reddit-search-engine-spec.md](file:///d:/github/RedditSearchEngine/reddit-search-engine-spec.md)) plus **Phase 10 (Future Scaling Roadmap)**.

```mermaid
flowchart TD
    P1["Phase 1: Scaffold & Infrastructure"] --> P2["Phase 2: Reddit OAuth2 & Resilient Client"]
    P2 --> P3["Phase 3: PostgreSQL System of Record"]
    P3 --> P4["Phase 4: Scheduled & Manual Ingestion"]
    P3 --> P5["Phase 5: Elasticsearch Mapping & Re-indexer"]
    P4 --> P5
    P5 --> P6["Phase 6: Hybrid Ranking Search API"]
    P5 --> P7["Phase 7: Dual Autocomplete (ES + Prefix Trie)"]
    P6 --> P8["Phase 8: React 19 Search & Admin UI"]
    P7 --> P8
    P8 --> P9["Phase 9: Hardening, Security & Full-Stack Testing"]
    P9 --> P10["Phase 10: Future Scale Extensions"]
```

---

## Phase 1 — Project Scaffold & Container Infrastructure

- **Objective**: Establish a reproducible local and containerized environment with version-aligned dependencies.
- **Key Deliverables**:
  - Maven Spring Boot 3.3.1 project ([backend/pom.xml](file:///d:/github/RedditSearchEngine/backend/pom.xml)) with Web, Data JPA, Data Elasticsearch (`8.13.4`), Validation, Lombok, springdoc-openapi, and Testcontainers.
  - Docker Compose ([docker-compose.yml](file:///d:/github/RedditSearchEngine/docker-compose.yml)) running PostgreSQL 15 and Elasticsearch **8.13.4** with healthchecks, plus optional `kibana` and full-stack `app` profiles ([backend/Dockerfile](file:///d:/github/RedditSearchEngine/backend/Dockerfile), [frontend/Dockerfile](file:///d:/github/RedditSearchEngine/frontend/Dockerfile)).
  - Root [.gitignore](file:///d:/github/RedditSearchEngine/.gitignore) and [.env.example](file:///d:/github/RedditSearchEngine/.env.example) keeping build artifacts and secrets out of git.

---

## Phase 2 — Reddit OAuth2 Authentication & Resilient API Client

- **Objective**: Authenticate cleanly with Reddit's OAuth2 `password` grant and fetch listings safely under rate limits and transient failures.
- **Key Deliverables**:
  - [RedditApiConfig.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/config/RedditApiConfig.java): Typed `@ConfigurationProperties` with `isConfigured()` credential check and normalized subreddit list.
  - [RedditAuthService.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/ingestion/RedditAuthService.java): Synchronized bearer token cache with a 60-second pre-expiry refresh window, `invalidateToken()` hook, and explicit detection of `invalid_grant` responses.
  - [RedditApiClient.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/ingestion/RedditApiClient.java):
    - Supports both `/r/{subreddit}/new` and `/r/{subreddit}/top?t=...` with multi-page `after`-cursor pagination (up to 1,000 items).
    - Reads `x-ratelimit-remaining` / `x-ratelimit-reset` headers to throttle pre-emptively.
    - Retries HTTP `429`, `5xx`, and network I/O failures using `Retry-After` or exponential backoff (`1s -> 2s -> 4s`, capped at `30s`), and refreshes the OAuth token once on `401`.
    - Validates subreddit names (`^[A-Za-z0-9_]{2,21}$`) to prevent path injection.

---

## Phase 3 — PostgreSQL System-of-Record Layer

- **Objective**: Persist raw Reddit posts idempotently so repeated polls update engagement metrics in place without duplicating rows.
- **Key Deliverables**:
  - [RedditPost.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/model/RedditPost.java): JPA entity mapped to `reddit_posts` with `TEXT` columns for arbitrarily long titles, bodies, URLs, and permalinks.
  - [RedditPostRepository.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/repository/RedditPostRepository.java): Native PostgreSQL `INSERT ... ON CONFLICT (id) DO UPDATE` query refreshing `score`, `num_comments`, `selftext`, `title`, `url`, `permalink`, and `ingested_at` inside a transaction.

---

## Phase 4 — Scheduled Polling, Backfill & Offline Sample Seeding

- **Objective**: Continuously ingest fresh posts when Reddit credentials are present, while providing a zero-credential sample dataset for immediate local use.
- **Key Deliverables**:
  - [IngestionService.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/ingestion/IngestionService.java) & [IngestionResult.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/ingestion/IngestionResult.java): Coordinates fetch -> PostgreSQL upsert -> Elasticsearch sync; isolates ES failures so primary DB writes never roll back.
  - [IngestionScheduler.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/ingestion/IngestionScheduler.java): Configurable `@Scheduled` poller (`INGESTION_RATE_MS`, default 5 min) that logs once and skips cleanly when credentials are absent, and isolates per-subreddit failures.
  - [SeedDataService.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/ingestion/SeedDataService.java) & [sample-posts.json](file:///d:/github/RedditSearchEngine/backend/src/main/resources/seed/sample-posts.json): 16 realistic technical posts with relative `ageHours` timestamps, auto-loaded on startup when the index is empty and Reddit credentials are not configured.

---

## Phase 5 — Elasticsearch Mapping, Indexing & Full Re-index

- **Objective**: Map posts into an analyzed Elasticsearch index optimized for English stemming, prefix matching, and zero-data-loss rebuilds.
- **Key Deliverables**:
  - [RedditPostDocument.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/model/RedditPostDocument.java): `@Document(indexName = "reddit_posts")` with `english` analyzers on `title` and `selftext`, `search_as_you_type` subfield `title.suggest`, and `keyword` / numeric / `date` filter & sort fields.
  - [PostDocumentMapper.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/indexing/PostDocumentMapper.java): Normalizes subreddits to lowercase and clamps negative scores to `>= 0`.
  - [ElasticsearchIndexer.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/indexing/ElasticsearchIndexer.java): Creates the index with mapping at startup, bulk-indexes ingested batches with index refresh, and implements paginated `reindexAllFromPostgres()` (`POST /api/admin/reindex`).

---

## Phase 6 — Hybrid Ranking Search API & Operational Endpoints

- **Objective**: Deliver relevant search results combining text match, popularity, and recency, alongside multi-subreddit filtering, sorting, and pagination.
- **Key Deliverables**:
  - [SearchService.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/search/SearchService.java): Builds Elasticsearch `function_score` queries (`multi_match` on `title^3, selftext` × `log2p(score)` × `gauss(createdUtc)`), wraps multi-subreddit `terms` filters in a `bool` query, supports `relevance` / `top` / `newest` sorting, and validates `page` (`>= 0`) and `size` (`1..100`).
  - [SearchController.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/search/SearchController.java): Exposes `/api/search`, `/api/posts/{id}`, `/api/subreddits`, `/api/status`, and admin endpoints (`/api/admin/ingest/{subreddit}`, `/api/admin/backfill/{subreddit}`, `/api/admin/seed`, `/api/admin/reindex`).

---

## Phase 7 — Dual Autocomplete API (ES `search_as_you_type` + Prefix Trie)

- **Objective**: Provide sub-50ms search-as-you-type suggestions from both indexed document titles and historical user queries.
- **Key Deliverables**:
  - **Option A (Product Title Suggestions)**: `SearchService.autocomplete(prefix)` queries `title.suggest`, `_2gram`, and `_3gram` with `TextQueryType.BoolPrefix`.
  - **Option B (In-Memory Query Prefix Trie)**: [QueryTrie.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/search/QueryTrie.java) stores normalized page-0 queries with `LongAdder` frequency counts and serves top-K prefix suggestions via `/api/autocomplete/queries`.
  - [AutocompleteController.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/search/AutocompleteController.java): Exposes both endpoints cleanly.

---

## Phase 8 — React 19 Single-Page Search & Admin Interface

- **Objective**: Build a responsive, accessible UI consuming all search, autocomplete, detail, and admin endpoints.
- **Key Deliverables**:
  - [api.js](file:///d:/github/RedditSearchEngine/frontend/src/api.js): Typed fetch client supporting `AbortController`, repeated `subreddit` params, structured `ApiError` messages, and `X-Admin-Key` headers.
  - [SearchBar.jsx](file:///d:/github/RedditSearchEngine/frontend/src/components/SearchBar.jsx): 200ms debounced combobox displaying grouped **Popular searches** and **Matching posts** with full keyboard navigation (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`).
  - [Filters.jsx](file:///d:/github/RedditSearchEngine/frontend/src/components/Filters.jsx): Multi-select subreddit badges, sort selector, live store counts, Reddit API configuration badge, and Seed / Reindex / Sync controls.
  - [ResultsList.jsx](file:///d:/github/RedditSearchEngine/frontend/src/components/ResultsList.jsx), [OnboardingCard.jsx](file:///d:/github/RedditSearchEngine/frontend/src/components/OnboardingCard.jsx), [PostModal.jsx](file:///d:/github/RedditSearchEngine/frontend/src/components/PostModal.jsx), and [App.jsx](file:///d:/github/RedditSearchEngine/frontend/src/App.jsx).

---

## Phase 9 — Error Handling, Security & Automated Verification

- **Objective**: Harden edge cases, lock down admin routes when deployed, and prove correctness across unit, web slice, component, and real-container integration tests.
- **Key Deliverables**:
  - [GlobalExceptionHandler.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/web/GlobalExceptionHandler.java) & [ApiError.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/web/ApiError.java): Uniform JSON error responses (`400`, `401`, `404`, `405`, `502`, `503`, `500`).
  - [AdminKeyInterceptor.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/web/AdminKeyInterceptor.java) & [WebConfig.java](file:///d:/github/RedditSearchEngine/backend/src/main/java/com/example/redditsearch/config/WebConfig.java): Constant-time `X-Admin-Key` check on `/api/admin/**` and configurable CORS origins.
  - Full backend JUnit 5 + Testcontainers suite and frontend Vitest + Testing Library + `oxlint` suite.

---

## Phase 10 — Future Scaling Roadmap (Optional Next Steps)

1. **Async Outbox / Kafka Indexing**: Replace synchronous `elasticsearchIndexer.indexPosts` inside `IngestionService` with a PostgreSQL transactional outbox or Kafka topic for high-volume subreddit streams.
2. **Date-Range Filtering & Highlighted Snippets**: Add `from`/`to` date pickers on `createdUtc` and Elasticsearch `<mark>` highlight fragments in search results.
3. **Cursor Pagination (`search_after`)**: Replace deep `page`/`size` offsets beyond 10,000 hits with Elasticsearch `search_after` + Point-in-Time (PIT).
4. **Comment Tree Indexing**: Optionally ingest `/r/{subreddit}/comments/{post_id}` to make top-level answers searchable alongside post bodies.
