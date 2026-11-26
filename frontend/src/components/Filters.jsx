const SyncIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" style={{ width: '13px', height: '13px', flexShrink: 0 }} aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
  </svg>
);

export default function Filters({
  subreddits = [],
  selectedSubreddits = [],
  onToggleSubreddit,
  onClearSubreddits,
  sortBy,
  onSortChange,
  status,
  pending = {},
  onIngest,
  onSeed,
  onReindex,
}) {
  const syncTargets = status?.trackedSubreddits?.length ? status.trackedSubreddits : subreddits;
  const apiConfigured = status?.redditApiConfigured === true;
  const usingPublicArchive = !apiConfigured && status?.ingestionSource === 'arctic-shift';
  const liveReady = apiConfigured || usingPublicArchive;
  const statusLabel = !status
    ? 'Reddit API: unknown'
    : apiConfigured
      ? 'Reddit API: configured'
      : usingPublicArchive
        ? 'Live source: Public archive (free)'
        : 'Reddit API: not configured';

  return (
    <aside className="sidebar" aria-label="Search filters and index controls">
      <div className="rail-section">
        <div className="rail-head">
          <h2 className="rail-title">Subreddits</h2>
          {selectedSubreddits.length > 0 && (
            <button type="button" className="clear-btn" onClick={onClearSubreddits}>
              Clear ({selectedSubreddits.length})
            </button>
          )}
        </div>
        {subreddits.length === 0 ? (
          <p className="muted-text">No subreddits tracked yet.</p>
        ) : (
          <div className="subreddit-list" role="group" aria-label="Filter by subreddit">
            {subreddits.map((sub) => {
              const active = selectedSubreddits.includes(sub);
              return (
                <button
                  type="button"
                  key={sub}
                  className={`sub-chip ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onToggleSubreddit(sub)}
                >
                  r/{sub}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="rail-section">
        <label className="rail-title" htmlFor="sort-select">
          Sort order
        </label>
        <select
          id="sort-select"
          className="select-input"
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value)}
        >
          <option value="relevance">Relevance (BM25 + recency)</option>
          <option value="top">Top upvotes</option>
          <option value="newest">Newest posts</option>
        </select>
      </div>

      <div className="rail-section">
        <h2 className="rail-title">Index controls</h2>

        <div className="api-status" data-testid="reddit-api-status">
          <span className={`status-dot ${liveReady ? 'ok' : 'off'}`} aria-hidden="true" />
          <span>{statusLabel}</span>
        </div>

        {status && (
          <p className="muted-text mono">
            {status.elasticsearchDocCount ?? 0} indexed · {status.postgresPostCount ?? 0} stored
          </p>
        )}

        <div className="admin-actions-col">
          <button
            type="button"
            className="btn btn--secondary admin-row-btn"
            disabled={Boolean(pending.seed)}
            onClick={onSeed}
          >
            <span>Load sample data</span>
            {pending.seed && <span className="busy-text">loading...</span>}
          </button>
          <button
            type="button"
            className="btn btn--secondary admin-row-btn"
            disabled={Boolean(pending.reindex)}
            onClick={onReindex}
          >
            <span>Rebuild search index</span>
            {pending.reindex && <span className="busy-text">rebuilding...</span>}
          </button>
        </div>

        {syncTargets.length > 0 && (
          <>
            <p className="muted-text">
              Pull latest posts per subreddit
              {liveReady ? '.' : ' (requires approved Reddit credentials).'}
            </p>
            <div className="admin-sync-list">
              {syncTargets.map((sub) => {
                const busy = Boolean(pending[`ingest:${sub}`]);
                return (
                  <button
                    type="button"
                    key={`ingest-${sub}`}
                    className="sync-row"
                    disabled={busy}
                    onClick={() => onIngest(sub)}
                  >
                    <span>Sync r/{sub}</span>
                    {busy ? <span className="busy-text">syncing...</span> : <SyncIcon />}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
