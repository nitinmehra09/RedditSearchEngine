import { formatCount, getRelativeTime, redditUrl } from '../format';

export default function ResultsList({ results, isLoading, onPostSelect }) {
  if (isLoading) {
    return (
      <div className="results-list" aria-busy="true" aria-label="Loading results">
        {[...Array(4)].map((_, index) => (
          <div key={`skeleton-${index}`} className="skeleton-card" data-testid="skeleton-card">
            <div className="skeleton skeleton-meta" />
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-body" />
            <div className="skeleton skeleton-footer" />
          </div>
        ))}
      </div>
    );
  }

  if (!results || results.length === 0) {
    return (
      <div className="surface-panel empty-state">
        <h3 className="empty-state__title">No posts found</h3>
        <p className="empty-state__text">
          No indexed posts matched your query and active subreddit filters. Clear a filter or try a broader search term.
        </p>
      </div>
    );
  }

  return (
    <div className="results-list">
      {results.map((post) => (
        <article key={post.id} className="result-card" onClick={() => onPostSelect(post.id)}>
          <div className="result-header">
            <div className="result-meta">
              <span className="result-subreddit">r/{post.subreddit}</span>
              <span className="meta-sep" aria-hidden="true">/</span>
              <span className="result-author">u/{post.author}</span>
              <span className="meta-sep" aria-hidden="true">·</span>
              <span className="result-time">{getRelativeTime(post.createdUtc)}</span>
            </div>

            <a
              href={redditUrl(post.permalink)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-link"
              onClick={(e) => e.stopPropagation()}
            >
              <span>reddit.com</span>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" style={{ width: '12px', height: '12px' }} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25" />
              </svg>
            </a>
          </div>

          <h2 className="result-title">
            <a
              href={redditUrl(post.permalink)}
              target="_blank"
              rel="noopener noreferrer"
              className="result-title-link"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
                  e.preventDefault();
                } else {
                  e.stopPropagation();
                }
              }}
            >
              {post.title}
            </a>
          </h2>

          {post.selftext && post.selftext.trim().length > 0 && (
            <p className="result-body">{post.selftext}</p>
          )}

          <div className="result-footer">
            <div className="stat-item score">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5 12 3m0 0 7.5 7.5M12 3v18" />
              </svg>
              <span>{formatCount(post.score)} upvotes</span>
            </div>
            <div className="stat-item">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 18.09c-.437-.099-.9-.12-1.348-.1h-.116a.8.8 0 0 1-.734-1.218A5.961 5.961 0 0 0 4.5 15.06a7.485 7.485 0 0 1-.5-3.06C4 7.444 8.03 3.75 13 3.75s9 3.694 9 8.25Z" />
              </svg>
              <span>{formatCount(post.numComments)} comments</span>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
