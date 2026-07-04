# Reddit Search Engine — Project Specification

## 1. Project Summary

Build a full-stack search engine over live Reddit data. The system continuously
ingests posts from chosen subreddits via the Reddit API, indexes them into
Elasticsearch, and exposes a search + autocomplete experience through a Spring
Boot REST API and a lightweight web frontend.

**Core capabilities:**
- Real-time ingestion of Reddit posts (title, body, author, subreddit, score, comments, timestamp)
- Full-text search with relevance ranking (BM25 via Elasticsearch, boosted by Reddit engagement signals)
- Autocomplete / search-as-you-type suggestions
- Filtering (by subreddit, date range, sort by relevance/score/date)
- Simple web UI to search and view results

---

## 2. Architecture Overview

```
┌─────────────────┐      ┌──────────────────────┐      ┌───────────────────┐
│  Reddit API      │ ---> │ Ingestion Service     │ ---> │ Postgres (raw      │
│  (OAuth2)        │      │ (Spring Scheduler)    │      │ post storage)      │
└─────────────────┘      └──────────────────────┘      └─────────┬──────────┘
                                                                    │
                                                                    v
                                                          ┌───────────────────┐
                                                          │ Indexer Service    │
                                                          │ (maps Post -> ES   │
                                                          │  document)         │
                                                          └─────────┬──────────┘
                                                                    v
                                                          ┌───────────────────┐
                                                          │  Elasticsearch     │
                                                          │  (reddit_posts     │
                                                          │   index)           │
                                                          └─────────┬──────────┘
                                                                    v
┌─────────────────┐      ┌──────────────────────┐      ┌───────────────────┐
│  Frontend        │ <--- │ Spring Boot REST API │ <--- │  Search / Autocomplete │
│  (React or HTML) │      │ /search, /autocomplete│      │  Service            │
└─────────────────┘      └──────────────────────┘      └───────────────────┘
```

**Why Postgres AND Elasticsearch?**
Postgres is the system of record (raw, unmodified data — safe to re-index anytime).
Elasticsearch is a derived, disposable search index built from Postgres. This
separation means you can change your ranking/index mappings later without
re-fetching data from Reddit.

---

## 3. Tech Stack

| Layer | Technology |
|---|---|
| Language | Java 17+ |
| Framework | Spring Boot 3.x |
| Search engine | Elasticsearch 8.x |
| Primary DB | PostgreSQL 15+ |
| Reddit access | Reddit OAuth2 API (`oauth.reddit.com`) via Spring `RestClient`/`WebClient` |
| Scheduling | Spring `@Scheduled` (later: Spring Batch or Kafka if scaling) |
| Frontend | React (Vite) — simple single-page search UI |
| Build tool | Maven |
| Containerization | Docker + Docker Compose (Postgres + Elasticsearch + app) |
| API docs | springdoc-openapi (Swagger UI) |

---

## 4. Reddit API Setup (do this first, manually, before coding)

1. Create a Reddit account (if not already) and go to https://www.reddit.com/prefs/apps
2. Create an app of type **"script"** (for a personal ingestion service) or
   **"web app"** if you want a full OAuth login flow later.
3. Note down: `client_id`, `client_secret`, and set a `redirect_uri` (can be
   `http://localhost:8080/callback` for script-type auth).
4. Reddit requires a descriptive `User-Agent` header on every request, e.g.
   `RedditSearchEngine/0.1 by <your_reddit_username>`. Requests without a
   proper User-Agent get rate-limited/blocked.
5. Auth flow to use: **OAuth2 "password" grant** (script apps) is simplest for
   a personal project — exchange client_id/secret + reddit username/password
   for a bearer token at `https://www.reddit.com/api/v1/access_token`.
6. Respect Reddit's rate limits (~100 requests/minute per OAuth client as of
   last known policy — **the agent building this should verify current limits
   in Reddit's API docs at build time**, since these change).
7. Store credentials in environment variables / `application.yml` with
   `${REDDIT_CLIENT_ID}` placeholders — never hardcode secrets.

**Endpoints to use for ingestion:**
- `GET /r/{subreddit}/new` — newest posts (primary ingestion source)
- `GET /r/{subreddit}/top?t=day` — top posts (for backfill/seeding data)
- `GET /r/{subreddit}/comments/{post_id}` — optional, if comments are indexed too

---

## 5. Data Model

### 5.1 Postgres entity: `RedditPost`

| Field | Type | Notes |
|---|---|---|
| id | String (PK) | Reddit's post ID (e.g. `t3_abc123`) |
| subreddit | String | e.g. "programming" |
| title | Text | |
| selftext | Text | Post body (may be empty for link posts) |
| author | String | |
| url | String | External link if link post |
| permalink | String | Reddit permalink |
| score | Integer | Upvotes - downvotes |
| numComments | Integer | |
| createdUtc | Instant | Original post time |
| ingestedAt | Instant | When our system pulled it |

### 5.2 Elasticsearch index: `reddit_posts`

Mapping should mark `title` and `selftext` as `text` fields (analyzed, for
full-text search) and `subreddit`, `author` as `keyword` fields (exact-match
filtering). `score`, `numComments`, `createdUtc` as filterable/sortable
numeric/date fields.

```json
{
  "mappings": {
    "properties": {
      "id":            { "type": "keyword" },
      "subreddit":     { "type": "keyword" },
      "title":         { "type": "text", "analyzer": "english" },
      "selftext":      { "type": "text", "analyzer": "english" },
      "author":        { "type": "keyword" },
      "score":         { "type": "integer" },
      "numComments":   { "type": "integer" },
      "createdUtc":    { "type": "date" },
      "permalink":     { "type": "keyword" }
    }
  }
}
```

---

## 6. Ranking Strategy

Elasticsearch's default similarity is **BM25** (already handles term
frequency saturation and document length normalization — no need to
hand-roll TF-IDF).

On top of pure text relevance, boost by Reddit's own popularity signal so
that a well-matched but low-quality post doesn't outrank a highly-upvoted
one. Use a **function_score** query:

```
final_score = bm25_relevance_score
              * log(1 + score)              // dampens runaway upvote counts
              * recency_decay(createdUtc)    // optional: slight boost for newer posts
```

Elasticsearch's `function_score` query with a `field_value_factor` on
`score` (using `modifier: log1p`) plus a `gauss` decay function on
`createdUtc` implements this directly — no custom Java scoring math needed.

---

## 7. Autocomplete Design

Two options — pick based on desired behavior:

**Option A — Elasticsearch `search_as_you_type` field type** (recommended):
Add a `search_as_you_type` field on `title`, and query it with a
`multi_match` / `bool_prefix` query. Handles prefix matching, typos
(with fuzziness), and multi-word phrases out of the box.

**Option B — Custom Trie in-memory (matches the "Trie or Prefix Trie" slide
concept)**: Build a Trie from indexed post titles + a running log of past
search queries, ranked by search frequency. More educational, more work,
doesn't scale as well as Option A but is a good learning exercise.

**Recommendation:** Use Option A for the actual product; optionally include
Option B as an additional learning module if the goal is to also demonstrate
data-structure knowledge.

---

## 8. REST API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/search?q=&subreddit=&sortBy=&page=&size=` | Main search endpoint |
| GET | `/api/autocomplete?prefix=` | Autocomplete suggestions |
| GET | `/api/subreddits` | List indexed/tracked subreddits |
| POST | `/api/admin/ingest/{subreddit}` | Manually trigger ingestion (admin/testing) |
| GET | `/api/posts/{id}` | Get single post detail |

**Example search response:**
```json
{
  "query": "distributed systems",
  "totalHits": 42,
  "results": [
    {
      "id": "t3_abc123",
      "title": "Understanding distributed systems consensus",
      "subreddit": "programming",
      "score": 512,
      "numComments": 88,
      "createdUtc": "2026-06-30T10:00:00Z",
      "permalink": "https://reddit.com/r/programming/..."
    }
  ]
}
```

---

## 9. Ingestion Scheduling

- `@Scheduled(fixedRate = 300000)` — poll each tracked subreddit's `/new`
  endpoint every 5 minutes.
- Deduplicate by Reddit post ID before inserting into Postgres (`ON CONFLICT
  DO NOTHING` / upsert).
- After successful Postgres insert, publish/index the same post into
  Elasticsearch (synchronously at first; move to an async event/queue —
  e.g. Spring Events or Kafka — if ingestion volume grows).
- Maintain a config-driven list of tracked subreddits (DB table or
  `application.yml` list), so subreddits can be added without redeploying.

---

## 10. Frontend Requirements

Simple React (Vite) single-page app:
- Search bar with debounced autocomplete dropdown (call `/api/autocomplete`
  on keystroke, debounce ~200ms)
- Results list: title (linking to Reddit permalink), subreddit badge,
  score, comment count, relative timestamp
- Filter sidebar: subreddit multi-select, sort dropdown (relevance / top /
  newest)
- Pagination controls
- Loading and empty-state handling

Keep styling minimal (plain CSS or Tailwind) — functionality over polish for v1.

---

## 11. Project Structure

```
reddit-search-engine/
├── backend/
│   ├── src/main/java/com/example/redditsearch/
│   │   ├── ingestion/
│   │   │   ├── RedditApiClient.java
│   │   │   ├── RedditAuthService.java      (OAuth token management)
│   │   │   └── IngestionScheduler.java
│   │   ├── indexing/
│   │   │   ├── ElasticsearchIndexer.java
│   │   │   └── PostDocumentMapper.java
│   │   ├── search/
│   │   │   ├── SearchController.java
│   │   │   ├── SearchService.java
│   │   │   └── AutocompleteController.java
│   │   ├── model/
│   │   │   ├── RedditPost.java             (JPA entity)
│   │   │   └── RedditPostDocument.java     (ES document)
│   │   ├── repository/
│   │   │   ├── RedditPostRepository.java   (JPA)
│   │   │   └── RedditPostSearchRepository.java (Spring Data ES)
│   │   └── config/
│   │       ├── ElasticsearchConfig.java
│   │       └── RedditApiConfig.java
│   ├── src/main/resources/application.yml
│   └── pom.xml
├── frontend/
│   ├── src/
│   │   ├── components/ (SearchBar, ResultsList, Filters)
│   │   └── App.jsx
│   └── package.json
├── docker-compose.yml   (postgres + elasticsearch + kibana optional)
└── README.md
```

---

## 12. Build Phases (recommended order for the agent)

1. **Scaffold**: Spring Boot project (Web, Data JPA, Data Elasticsearch,
   PostgreSQL driver, Validation, Lombok, springdoc-openapi) + Docker Compose
   for Postgres + Elasticsearch.
2. **Reddit auth + client**: implement OAuth token fetch/refresh, a typed
   client for `/r/{subreddit}/new`.
3. **Postgres layer**: `RedditPost` entity, repository, DTO mapping from
   Reddit API JSON.
4. **Ingestion scheduler**: pull + upsert into Postgres on a timer.
5. **Elasticsearch layer**: index mapping, Spring Data Elasticsearch
   repository, indexer service that syncs Postgres → ES after ingestion.
6. **Search API**: `/api/search` with `function_score` ranking query,
   filters, pagination.
7. **Autocomplete API**: `search_as_you_type` field + endpoint.
8. **Frontend**: React app consuming the two main endpoints.
9. **Polish**: error handling, rate-limit backoff on Reddit calls, basic
   tests, README with setup instructions.

---

## 13. Skills / Knowledge Required to Build This

- **Java + Spring Boot fundamentals**: REST controllers, services,
  dependency injection, `@Scheduled` tasks, configuration properties.
- **Spring Data JPA**: entity mapping, repositories, upsert patterns.
- **Spring Data Elasticsearch** (or the raw Java Elasticsearch client):
  index mapping definition, `function_score` / bool queries, pagination
  (`from`/`size` or `search_after`).
- **OAuth2 client flow**: fetching and refreshing bearer tokens, adding
  auth headers to outbound HTTP calls (`RestClient` or `WebClient`).
- **Elasticsearch concepts**: analyzers, `text` vs `keyword` fields, BM25
  scoring, `search_as_you_type`, decay/boost functions.
- **Docker Compose**: running multi-container local dev environments.
- **REST API design**: pagination, filtering, DTOs vs entities.
- **React basics**: hooks (`useState`, `useEffect`), debounced input,
  fetch calls to a backend API.
- **Basic rate-limiting/backoff handling** for third-party API calls.
- (Optional, for the from-scratch learning module) **Information
  retrieval fundamentals**: inverted indexes, TF-IDF, BM25 math, and
  trie/prefix-tree data structures — useful even though Elasticsearch
  handles this internally, to understand *what* it's doing.

---

## 14. Notes / Things to Verify at Build Time

- Reddit API rate limits and OAuth grant-type availability may have
  changed — check current Reddit API developer docs before finalizing
  the auth approach.
- Elasticsearch version compatibility with the chosen Spring Data
  Elasticsearch version should be checked against the Spring Boot version
  in use.
- Decide early whether ingestion indexes into Elasticsearch synchronously
  (simpler) or via an event/queue (more scalable) — start synchronous, note
  it as a future improvement.
