# Reddit Search Engine

A high-fidelity full-stack search engine built to fetch, index, search, and autocomplete posts from live Reddit streams. 

The application utilizes **Java + Spring Boot** for the backend, **PostgreSQL** as the primary storage layer, **Elasticsearch** for relevance-based search indexing, and **React (Vite)** for the responsive frontend web interface.

---

## Architecture Overview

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
│  (React + Vite)  │      │ /search, /autocomplete│      │  Service            │
└─────────────────┘      └──────────────────────┘      └───────────────────┘
```

- **PostgreSQL**: System of record containing raw, unmodified Reddit posts (enforces de-duplication with `ON CONFLICT DO UPDATE` so post upvotes/comments stay fresh).
- **Elasticsearch**: A derived search index populated by the indexer. Features custom analyzer mapping with `search_as_you_type` capabilities for autocomplete suggestion strings.
- **Relevance Ranking**: BM25 query relevance boosted by post upvotes count (`log1p(score)`) and recency decay factor (using a Gaussian curve peaking at current time and decaying by 50% over 7 days).

---

## Prerequisites

Before running the application, make sure you have installed:
1. **Java 17 JDK**
2. **Maven 3.9+**
3. **Docker & Docker Compose**
4. **Node.js (v18+) and npm**

---

## Step 1: Start Infrastructure (Postgres + Elasticsearch)

Start the required PostgreSQL and Elasticsearch instances locally using Docker Compose. In the project root, run:

```bash
docker-compose up -d
```

- **PostgreSQL**: Accessible at `localhost:5432` (Username: `reddit_user`, Password: `reddit_password`, DB: `reddit_db`)
- **Elasticsearch**: Accessible at `http://localhost:9200` (Security disabled for development)
- **Kibana (Optional)**: Explore search indices at `http://localhost:5601`

---

## Step 2: Register a Reddit App (Get API Credentials)

The ingestion service retrieves live data from the Reddit API. You must register a script app to get credentials:

1. Go to your Reddit App Preferences: **https://www.reddit.com/prefs/apps**
2. Click **create app** or **create another app** at the bottom.
3. Select **script** as the app type.
4. Input details:
   - **name**: `RedditSearchEngine`
   - **redirect uri**: `http://localhost:8080/callback`
5. Click **create app** and note down:
   - **Client ID**: The alphanumeric ID displayed under the app name.
   - **Client Secret**: The secret value.

---

## Step 3: Run the Backend

Configure your Reddit credentials as environment variables and start the Spring Boot backend server.

### Windows (PowerShell)
```powershell
$env:REDDIT_CLIENT_ID="YOUR_CLIENT_ID"
$env:REDDIT_CLIENT_SECRET="YOUR_CLIENT_SECRET"
$env:REDDIT_USERNAME="YOUR_REDDIT_USERNAME"
$env:REDDIT_PASSWORD="YOUR_REDDIT_PASSWORD"
$env:REDDIT_USER_AGENT="RedditSearchEngine/0.1 by YOUR_REDDIT_USERNAME"
$env:REDDIT_TRACKED_SUBREDDITS="programming,java,springboot,elasticsearch"

cd backend
mvn spring-boot:run
```

### Linux / macOS (Bash)
```bash
export REDDIT_CLIENT_ID="YOUR_CLIENT_ID"
export REDDIT_CLIENT_SECRET="YOUR_CLIENT_SECRET"
export REDDIT_USERNAME="YOUR_REDDIT_USERNAME"
export REDDIT_PASSWORD="YOUR_REDDIT_PASSWORD"
export REDDIT_USER_AGENT="RedditSearchEngine/0.1 by YOUR_REDDIT_USERNAME"
export REDDIT_TRACKED_SUBREDDITS="programming,java,springboot,elasticsearch"

cd backend
mvn spring-boot:run
```

The server starts on port `8080`. 
- **Swagger Documentation**: Browse available routes at `http://localhost:8080/swagger-ui/index.html`

---

## Step 4: Run the Frontend

The React frontend utilizes Vite and proxies requests to the backend server.

```bash
cd frontend
npm install
npm run dev
```

The frontend local server starts on: **`http://localhost:5173`**

---

## API Documentation

### REST Routes:
- **`GET /api/search?q={query}&subreddit={subreddit}&sortBy={sortBy}&page={page}&size={size}`**
  - Performs full-text search using BM25 boosted by upvotes count and recency.
  - `sortBy` options: `relevance` (default), `top` (upvote count descending), `newest` (date descending).
- **`GET /api/autocomplete?prefix={prefix}`**
  - Autocomplete search suggestions (returns list of matching post title strings).
- **`GET /api/subreddits`**
  - Lists the configured tracked subreddits.
- **`GET /api/posts/{id}`**
  - Fetches the details of a single post by its unique ID.
- **`POST /api/admin/ingest/{subreddit}?limit={limit}`**
  - Manually trigger post ingestion for administrative/testing purposes.
