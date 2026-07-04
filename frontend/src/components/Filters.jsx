import React, { useState } from 'react';

export default function Filters({
  subreddits,
  selectedSubreddit,
  onSubredditSelect,
  sortBy,
  onSortChange,
  onIngestTrigger
}) {
  const [ingesting, setIngesting] = useState({});

  const handleIngest = async (sub) => {
    setIngesting(prev => ({ ...prev, [sub]: true }));
    try {
      await onIngestTrigger(sub);
    } finally {
      setIngesting(prev => ({ ...prev, [sub]: false }));
    }
  };

  return (
    <div className="sidebar">
      {/* Subreddit Filter Card */}
      <div className="card">
        <div className="filter-section">
          <div className="filter-title">
            <span>Subreddits</span>
            {selectedSubreddit && (
              <button className="clear-btn" onClick={() => onSubredditSelect(null)}>
                Clear Filter
              </button>
            )}
          </div>
          <div className="subreddit-badges">
            {subreddits.map((sub) => (
              <button
                key={sub}
                className={`badge ${selectedSubreddit === sub ? 'active' : ''}`}
                onClick={() => onSubredditSelect(selectedSubreddit === sub ? null : sub)}
              >
                r/{sub}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sort Options Card */}
      <div className="card">
        <div className="filter-section">
          <h3 className="filter-title">Sort By</h3>
          <select
            className="select-input"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
          >
            <option value="relevance">Relevance (Default)</option>
            <option value="top">Top Upvotes</option>
            <option value="newest">Newest Posts</option>
          </select>
        </div>
      </div>

      {/* Developer Admin Card */}
      <div className="card">
        <div className="filter-section">
          <h3 className="filter-title" style={{ color: '#94a3b8', fontSize: '0.95rem' }}>
            Admin Panel
          </h3>
          <p style={{ fontSize: '0.8rem', color: '#64748b', lineHeight: 1.4 }}>
            Manually trigger ingestion from Reddit's live stream.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.25rem' }}>
            {subreddits.map((sub) => (
              <button
                key={`ingest-${sub}`}
                className="btn-secondary"
                style={{
                  fontSize: '0.8rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.5rem 0.75rem',
                  opacity: ingesting[sub] ? 0.7 : 1
                }}
                disabled={ingesting[sub]}
                onClick={() => handleIngest(sub)}
              >
                <span>Sync r/{sub}</span>
                {ingesting[sub] ? (
                  <span style={{ fontSize: '0.75rem', color: '#ff4500' }}>syncing...</span>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '12px', height: '12px' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
