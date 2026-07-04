import React, { useState, useEffect } from 'react';
import SearchBar from './components/SearchBar';
import Filters from './components/Filters';
import ResultsList from './components/ResultsList';

export default function App() {
  // Search parameters state
  const [query, setQuery] = useState('');
  const [selectedSubreddit, setSelectedSubreddit] = useState(null);
  const [sortBy, setSortBy] = useState('relevance');
  const [page, setPage] = useState(0);
  const pageSize = 10;

  // Data fetching state
  const [subreddits, setSubreddits] = useState([]);
  const [results, setResults] = useState([]);
  const [totalHits, setTotalHits] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  // Modal details state
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [selectedPostDetails, setSelectedPostDetails] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  // Status feedback state
  const [alertMessage, setAlertMessage] = useState(null);

  // Fetch subreddits list on mount
  useEffect(() => {
    async function fetchSubreddits() {
      try {
        const response = await fetch('/api/subreddits');
        if (response.ok) {
          const list = await response.json();
          setSubreddits(list);
        }
      } catch (err) {
        console.error('Error fetching subreddits list:', err);
      }
    }
    fetchSubreddits();
  }, []);

  // Fetch search results whenever search parameters change
  useEffect(() => {
    async function fetchResults() {
      setIsLoading(true);
      try {
        let url = `/api/search?q=${encodeURIComponent(query)}&sortBy=${sortBy}&page=${page}&size=${pageSize}`;
        if (selectedSubreddit) {
          url += `&subreddit=${encodeURIComponent(selectedSubreddit)}`;
        }
        
        const response = await fetch(url);
        if (response.ok) {
          const data = await response.json();
          setResults(data.results || []);
          setTotalHits(data.totalHits || 0);
        }
      } catch (err) {
        console.error('Error fetching search results:', err);
      } finally {
        setIsLoading(false);
      }
    }

    fetchResults();
  }, [query, selectedSubreddit, sortBy, page]);

  // Fetch post details when a post card is clicked
  useEffect(() => {
    if (!selectedPostId) {
      setSelectedPostDetails(null);
      return;
    }

    async function fetchPostDetail() {
      setModalLoading(true);
      try {
        const response = await fetch(`/api/posts/${selectedPostId}`);
        if (response.ok) {
          const details = await response.json();
          setSelectedPostDetails(details);
        }
      } catch (err) {
        console.error('Error fetching post details:', err);
      } finally {
        setModalLoading(false);
      }
    }

    fetchPostDetail();
  }, [selectedPostId]);

  // Trigger manual API Ingestion
  const handleIngestTrigger = async (sub) => {
    showAlert(`Starting sync for r/${sub}...`, 'info');
    try {
      const response = await fetch(`/api/admin/ingest/${sub}?limit=25`, {
        method: 'POST',
      });
      if (response.ok) {
        const posts = await response.json();
        showAlert(`Successfully fetched & indexed ${posts.length} posts for r/${sub}!`, 'success');
        // Refresh search results to show new data
        setPage(0);
        // Quick trigger refresh
        setQuery(prev => prev + ' ');
        setTimeout(() => setQuery(prev => prev.trim()), 50);
      } else {
        showAlert(`Ingestion failed. Ensure Reddit API credentials are configured.`, 'error');
      }
    } catch (err) {
      console.error('Error triggering manual ingestion:', err);
      showAlert(`Network error: Ingestion trigger failed.`, 'error');
    }
  };

  const showAlert = (message, type = 'success') => {
    setAlertMessage({ message, type });
    setTimeout(() => setAlertMessage(null), 5000);
  };

  const handleSearch = (newQuery) => {
    setQuery(newQuery);
    setPage(0); // Reset page on new query
  };

  const handleSubredditSelect = (sub) => {
    setSelectedSubreddit(sub);
    setPage(0); // Reset page on filter change
  };

  const handleSortChange = (newSortBy) => {
    setSortBy(newSortBy);
    setPage(0); // Reset page on sort change
  };

  const totalPages = Math.ceil(totalHits / pageSize);

  return (
    <div className="app-container">
      {/* Toast Alert Notification */}
      {alertMessage && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '1rem 1.5rem',
            borderRadius: '10px',
            background: alertMessage.type === 'error' ? '#ef4444' : alertMessage.type === 'info' ? '#3b82f6' : '#10b981',
            color: 'white',
            fontWeight: 600,
            fontSize: '0.9rem',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
            zIndex: 9999,
            animation: 'slideUp 0.3s ease-out'
          }}
        >
          {alertMessage.message}
        </div>
      )}

      {/* Header */}
      <header className="app-header">
        <div className="logo-container" onClick={() => handleSearch('')}>
          <div className="logo-icon">R</div>
          <h1 className="logo-text">Reddit<span>Search</span></h1>
        </div>
        <div className="admin-actions">
          <a
            href="http://localhost:8080/swagger-ui/index.html"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary"
            style={{ display: 'flex', gap: '8px', alignItems: 'center', textDecoration: 'none', fontSize: '0.85rem' }}
          >
            <span>Swagger Docs</span>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '14px', height: '14px' }}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
            </svg>
          </a>
        </div>
      </header>

      {/* Search and Dashboard Grid */}
      <main style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <SearchBar onSearch={handleSearch} initialValue={query} />

        <div className="dashboard">
          {/* Sidebar Filters */}
          <Filters
            subreddits={subreddits}
            selectedSubreddit={selectedSubreddit}
            onSubredditSelect={handleSubredditSelect}
            sortBy={sortBy}
            onSortChange={handleSortChange}
            onIngestTrigger={handleIngestTrigger}
          />

          {/* Results Area */}
          <div className="content-area">
            <div className="results-header">
              <div className="results-count">
                {isLoading ? (
                  <span>Searching...</span>
                ) : (
                  <>
                    Found <span>{totalHits.toLocaleString()}</span> results
                    {selectedSubreddit && <> in <span>r/{selectedSubreddit}</span></>}
                  </>
                )}
              </div>
            </div>

            <ResultsList
              results={results}
              isLoading={isLoading}
              onPostSelect={setSelectedPostId}
            />

            {/* Pagination Controls */}
            {totalPages > 1 && !isLoading && (
              <div className="pagination">
                <button
                  className="page-btn"
                  disabled={page === 0}
                  onClick={() => setPage(prev => prev - 1)}
                  aria-label="Previous Page"
                >
                  &larr;
                </button>
                <span className="page-info">
                  Page <strong>{page + 1}</strong> of <strong>{totalPages}</strong>
                </span>
                <button
                  className="page-btn"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage(prev => prev + 1)}
                  aria-label="Next Page"
                >
                  &rarr;
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Post Detail Modal */}
      {selectedPostId && (
        <div className="modal-overlay" onClick={() => setSelectedPostId(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedPostId(null)} aria-label="Close modal">
              &times;
            </button>
            
            <div className="modal-body-content">
              {modalLoading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1rem 0' }}>
                  <div className="skeleton" style={{ height: '14px', width: '30%' }}></div>
                  <div className="skeleton" style={{ height: '32px', width: '90%' }}></div>
                  <div className="skeleton" style={{ height: '200px', width: '100%' }}></div>
                </div>
              ) : selectedPostDetails ? (
                <>
                  {/* Meta */}
                  <div className="result-meta" style={{ fontSize: '0.85rem' }}>
                    <span className="result-subreddit" style={{ fontSize: '0.9rem' }}>r/{selectedPostDetails.subreddit}</span>
                    <span>•</span>
                    <span className="result-author">Posted by u/{selectedPostDetails.author}</span>
                    <span>•</span>
                    <span className="result-time">{new Date(selectedPostDetails.createdUtc).toLocaleString()}</span>
                  </div>

                  {/* Title */}
                  <h2 style={{ fontFamily: 'var(--font-title)', fontSize: '1.75rem', fontWeight: 700, lineHeight: 1.3 }}>
                    {selectedPostDetails.title}
                  </h2>

                  {/* Body Text */}
                  {selectedPostDetails.selftext ? (
                    <div className="modal-body-text">{selectedPostDetails.selftext}</div>
                  ) : (
                    <div style={{ padding: '1.5rem', background: 'rgba(255, 255, 255, 0.02)', borderRadius: '10px', color: '#64748b', fontSize: '0.95rem', fontStyle: 'italic' }}>
                      This is a link post.
                    </div>
                  )}

                  {/* URL / Link detail if external */}
                  {selectedPostDetails.url && !selectedPostDetails.url.includes('reddit.com') && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <span style={{ fontSize: '0.85rem', color: '#64748b', display: 'block', marginBottom: '0.5rem' }}>External Link:</span>
                      <a href={selectedPostDetails.url} target="_blank" rel="noopener noreferrer" className="btn-primary" style={{ fontSize: '0.9rem' }}>
                        <span>Open External Link</span>
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '14px', height: '14px' }}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                        </svg>
                      </a>
                    </div>
                  )}

                  {/* Stats & Actions Footer */}
                  <div className="result-footer" style={{ marginTop: '1.5rem', paddingTo: '1.5rem' }}>
                    <div className="stat-item score">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5 12 3m0 0 7.5 7.5M12 3v18" />
                      </svg>
                      <span>{selectedPostDetails.score.toLocaleString()} upvotes</span>
                    </div>
                    <div className="stat-item">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 18.09c-.437-.099-.9-.12-1.348-.1h-.116a.8.8 0 0 1-.734-1.218A5.961 5.961 0 0 0 4.5 15.06a7.485 7.485 0 0 1-.5-3.06C4 7.444 8.03 3.75 13 3.75s9 3.694 9 8.25Z" />
                      </svg>
                      <span>{selectedPostDetails.numComments.toLocaleString()} comments</span>
                    </div>
                    
                    <a
                      href={selectedPostDetails.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary"
                      style={{ marginLeft: 'auto' }}
                    >
                      <span>View on Reddit</span>
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '14px', height: '14px' }}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                      </svg>
                    </a>
                  </div>
                </>
              ) : (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                  Could not load post details.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
