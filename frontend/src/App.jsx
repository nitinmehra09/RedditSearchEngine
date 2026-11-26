import { useCallback, useEffect, useState } from 'react';
import {
  fetchStatus,
  fetchSubreddits,
  reindex,
  searchPosts,
  seedSampleData,
  triggerIngest,
} from './api';
import SearchBar from './components/SearchBar';
import Filters from './components/Filters';
import ResultsList from './components/ResultsList';
import OnboardingCard from './components/OnboardingCard';
import PostModal from './components/PostModal';

const PAGE_SIZE = 10;

export default function App() {
  const [query, setQuery] = useState('');
  const [selectedSubreddits, setSelectedSubreddits] = useState([]);
  const [sortBy, setSortBy] = useState('relevance');
  const [page, setPage] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const [subreddits, setSubreddits] = useState([]);
  const [status, setStatus] = useState(null);
  const [results, setResults] = useState([]);
  const [totalHits, setTotalHits] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [searchError, setSearchError] = useState(null);

  const [pending, setPending] = useState({});
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [alertMessage, setAlertMessage] = useState(null);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('reddit-search-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('reddit-search-theme', theme);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [theme]);

  const showAlert = useCallback((message, type = 'success') => {
    setAlertMessage({ message, type });
  }, []);

  useEffect(() => {
    if (!alertMessage) return undefined;
    const timer = setTimeout(() => setAlertMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [alertMessage]);

  const loadMetadata = useCallback(async (signal) => {
    const [subsRes, statusRes] = await Promise.allSettled([
      fetchSubreddits({ signal }),
      fetchStatus({ signal }),
    ]);
    if (signal?.aborted) return;
    if (subsRes.status === 'fulfilled' && Array.isArray(subsRes.value)) {
      setSubreddits(subsRes.value);
    }
    if (statusRes.status === 'fulfilled' && statusRes.value) {
      setStatus(statusRes.value);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadMetadata(controller.signal);
    return () => controller.abort();
  }, [loadMetadata]);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setSearchError(null);

    searchPosts(
      {
        q: query,
        subreddits: selectedSubreddits,
        sortBy,
        page,
        size: PAGE_SIZE,
      },
      { signal: controller.signal }
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        const hits = Number(data?.totalHits ?? 0);
        const pages =
          typeof data?.totalPages === 'number'
            ? data.totalPages
            : Math.ceil(hits / PAGE_SIZE);
        setResults(Array.isArray(data?.results) ? data.results : []);
        setTotalHits(hits);
        setTotalPages(pages);
        setIsLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        setResults([]);
        setTotalHits(0);
        setTotalPages(0);
        setSearchError(err.message || 'Search failed.');
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [query, selectedSubreddits, sortBy, page, refreshKey]);

  const setBusy = (key, value) => {
    setPending((prev) => ({ ...prev, [key]: value }));
  };

  const triggerRefresh = async () => {
    await loadMetadata();
    setPage(0);
    setRefreshKey((prev) => prev + 1);
  };

  const handleIngest = async (sub) => {
    const key = `ingest:${sub}`;
    setBusy(key, true);
    showAlert(`Syncing r/${sub}...`, 'info');
    try {
      const res = await triggerIngest(sub, 25);
      const fetched = res?.fetchedCount ?? 0;
      const indexed = res?.indexedCount ?? fetched;
      showAlert(`Synced r/${sub}: fetched ${fetched}, indexed ${indexed} posts.`, 'success');
      await triggerRefresh();
    } catch (err) {
      showAlert(err.message || `Ingestion failed for r/${sub}.`, 'error');
    } finally {
      setBusy(key, false);
    }
  };

  const handleSeed = async () => {
    setBusy('seed', true);
    try {
      const res = await seedSampleData();
      const indexed = res?.indexedCount ?? res?.fetchedCount ?? 0;
      showAlert(`Loaded ${indexed} sample posts into PostgreSQL and Elasticsearch.`, 'success');
      await triggerRefresh();
    } catch (err) {
      showAlert(err.message || 'Failed to load sample data.', 'error');
    } finally {
      setBusy('seed', false);
    }
  };

  const handleReindex = async () => {
    setBusy('reindex', true);
    try {
      const res = await reindex();
      showAlert(`Rebuilt search index (${res?.reindexedCount ?? 0} documents).`, 'success');
      await triggerRefresh();
    } catch (err) {
      showAlert(err.message || 'Failed to rebuild search index.', 'error');
    } finally {
      setBusy('reindex', false);
    }
  };

  const handleReset = () => {
    setQuery('');
    setSelectedSubreddits([]);
    setSortBy('relevance');
    setPage(0);
  };

  const handleSearch = (newQuery) => {
    setQuery(newQuery);
    setPage(0);
  };

  const handleToggleSubreddit = (sub) => {
    setSelectedSubreddits((prev) =>
      prev.includes(sub) ? prev.filter((item) => item !== sub) : [...prev, sub]
    );
    setPage(0);
  };

  const handleClearSubreddits = () => {
    setSelectedSubreddits([]);
    setPage(0);
  };

  const handleSortChange = (newSortBy) => {
    setSortBy(newSortBy);
    setPage(0);
  };

  const showOnboarding =
    !isLoading &&
    !searchError &&
    status !== null &&
    status.elasticsearchDocCount === 0 &&
    totalHits === 0 &&
    query.trim() === '' &&
    selectedSubreddits.length === 0;

  const swaggerUrl = `${import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080'}/swagger-ui/index.html`;
  const indexedDocs = status?.elasticsearchDocCount ?? 0;
  const subCount = subreddits.length;

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="nav">
        <div className="wrap nav__wrap">
          <button
            type="button"
            className="brand-btn"
            onClick={handleReset}
            aria-label="Reset search"
          >
            <span className="brand-mark" aria-hidden="true">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <circle cx="10.5" cy="10.5" r="5.5" />
                <path strokeLinecap="square" d="M15 15l4.5 4.5" />
              </svg>
            </span>
            <span className="brand-name">Reddit Search</span>
          </button>

          <div className="nav__right">
            {status && (
              <span className="nav__meta">
                {indexedDocs.toLocaleString()} indexed · {subCount} subreddits
              </span>
            )}
            <button
              type="button"
              className="btn btn--secondary theme-toggle"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            >
              {theme === 'light' ? 'Dark' : 'Light'}
            </button>
            <a
              href={swaggerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="nav__link"
            >
              <span>API docs</span>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" style={{ width: '14px', height: '14px' }}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
              </svg>
            </a>
          </div>
        </div>
      </header>

      <main id="main-content" className="page-main">
        <div className="wrap">
          <section className="search-hero" aria-labelledby="page-heading">
            <div className="search-hero__top">
              <h1 id="page-heading" className="search-hero__title">
                Search indexed Reddit posts
              </h1>
              <span className="search-hero__fact">
                BM25 · log2p(score) · 7d decay
              </span>
            </div>
            <SearchBar onSearch={handleSearch} value={query} />
          </section>

          <div className="workspace">
            <Filters
              subreddits={subreddits}
              selectedSubreddits={selectedSubreddits}
              onToggleSubreddit={handleToggleSubreddit}
              onClearSubreddits={handleClearSubreddits}
              sortBy={sortBy}
              onSortChange={handleSortChange}
              status={status}
              pending={pending}
              onIngest={handleIngest}
              onSeed={handleSeed}
              onReindex={handleReindex}
            />

            <section className="content-area" aria-label="Search results">
              <div className="results-toolbar">
                <div className="results-count">
                  {isLoading ? (
                    <span>Searching...</span>
                  ) : searchError ? (
                    <span>Search unavailable</span>
                  ) : (
                    <>
                      <strong>{totalHits.toLocaleString()}</strong> results
                      {selectedSubreddits.length > 0 && (
                        <>
                          {' '}in{' '}
                          <strong>{selectedSubreddits.map((s) => `r/${s}`).join(', ')}</strong>
                        </>
                      )}
                    </>
                  )}
                </div>
                {totalPages > 1 && !isLoading && !searchError && (
                  <span className="page-info">
                    Page <strong>{page + 1}</strong> of <strong>{totalPages}</strong>
                  </span>
                )}
              </div>

              {searchError ? (
                <div className="error-banner" role="alert">
                  <div className="error-banner__body">
                    <strong className="error-banner__title">Could not complete search</strong>
                    <p className="error-banner__msg">{searchError}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setRefreshKey((prev) => prev + 1)}
                  >
                    Retry search
                  </button>
                </div>
              ) : showOnboarding ? (
                <OnboardingCard
                  onSeed={handleSeed}
                  seeding={Boolean(pending.seed)}
                  redditApiConfigured={status?.redditApiConfigured === true}
                />
              ) : (
                <ResultsList
                  results={results}
                  isLoading={isLoading}
                  onPostSelect={setSelectedPostId}
                />
              )}

              {totalPages > 1 && !isLoading && !searchError && (
                <nav className="pagination" aria-label="Search results pagination">
                  <span className="page-info">
                    Page <strong>{page + 1}</strong> of <strong>{totalPages}</strong>
                  </span>
                  <div className="page-controls">
                    <button
                      type="button"
                      className="btn btn--secondary"
                      disabled={page === 0}
                      onClick={() => setPage((prev) => prev - 1)}
                      aria-label="Previous Page"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      disabled={page >= totalPages - 1}
                      onClick={() => setPage((prev) => prev + 1)}
                      aria-label="Next Page"
                    >
                      Next
                    </button>
                  </div>
                </nav>
              )}
            </section>
          </div>
        </div>
      </main>

      {alertMessage && (
        <div role="status" className={`toast-alert toast-${alertMessage.type}`}>
          {alertMessage.message}
        </div>
      )}

      {selectedPostId && (
        <PostModal
          postId={selectedPostId}
          onClose={() => setSelectedPostId(null)}
        />
      )}
    </>
  );
}
