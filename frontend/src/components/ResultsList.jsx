import React from 'react';

// Helper function to format relative timestamps
function getRelativeTime(timestamp) {
  if (!timestamp) return '';
  const now = new Date();
  const past = new Date(timestamp);
  const msPerMinute = 60 * 1000;
  const msPerHour = msPerMinute * 60;
  const msPerDay = msPerHour * 24;
  const msPerMonth = msPerDay * 30;
  const msPerYear = msPerDay * 365;

  const elapsed = now - past;

  if (elapsed < msPerMinute) {
    return 'just now';
  } else if (elapsed < msPerHour) {
    const mins = Math.round(elapsed / msPerMinute);
    return mins === 1 ? '1 minute ago' : `${mins} minutes ago`;
  } else if (elapsed < msPerDay) {
    const hours = Math.round(elapsed / msPerHour);
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  } else if (elapsed < msPerMonth) {
    const days = Math.round(elapsed / msPerDay);
    return days === 1 ? '1 day ago' : `${days} days ago`;
  } else if (elapsed < msPerYear) {
    const months = Math.round(elapsed / msPerMonth);
    return months === 1 ? '1 month ago' : `${months} months ago`;
  } else {
    const years = Math.round(elapsed / msPerYear);
    return years === 1 ? '1 year ago' : `${years} years ago`;
  }
}

export default function ResultsList({ results, isLoading, onPostSelect }) {
  // Render loading skeletons
  if (isLoading) {
    return (
      <div className="results-list">
        {[...Array(4)].map((_, index) => (
          <div key={`skeleton-${index}`} className="skeleton-card">
            <div className="skeleton skeleton-meta"></div>
            <div className="skeleton skeleton-title"></div>
            <div className="skeleton skeleton-body"></div>
            <div className="skeleton skeleton-footer"></div>
          </div>
        ))}
      </div>
    );
  }

  // Render empty state
  if (!results || results.length === 0) {
    return (
      <div className="card empty-state">
        <div className="empty-icon">🔎</div>
        <h3 style={{ fontSize: '1.25rem', fontWeight: 600 }}>No posts found</h3>
        <p style={{ color: '#64748b', maxWidth: '400px', fontSize: '0.9rem', lineHeight: 1.5 }}>
          We couldn't find any results matching your search. Try adjusting your search query or clear active filters.
        </p>
      </div>
    );
  }

  return (
    <div className="results-list">
      {results.map((post) => (
        <div
          key={post.id}
          className="result-card"
          onClick={() => onPostSelect(post.id)}
        >
          {/* Card Meta Header */}
          <div className="result-header">
            <div className="result-meta">
              <span className="result-subreddit">r/{post.subreddit}</span>
              <span>•</span>
              <span className="result-author">Posted by u/{post.author}</span>
              <span>•</span>
              <span className="result-time">{getRelativeTime(post.createdUtc)}</span>
            </div>
            {/* Click to open externally badge */}
            <a
              href={post.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="badge"
              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', display: 'flex', gap: '4px', alignItems: 'center' }}
              onClick={(e) => e.stopPropagation()} // Prevent triggering parent card modal click
            >
              <span>reddit.com</span>
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '10px', height: '10px' }}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
              </svg>
            </a>
          </div>

          {/* Title */}
          <h2 className="result-title">
            {post.title}
          </h2>

          {/* Self Text Snippet */}
          {post.selftext && post.selftext.trim().length > 0 && (
            <p className="result-body">
              {post.selftext}
            </p>
          )}

          {/* Stats Footer */}
          <div className="result-footer">
            <div className="stat-item score">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5 12 3m0 0 7.5 7.5M12 3v18" />
              </svg>
              <span>{post.score.toLocaleString()} upvotes</span>
            </div>
            <div className="stat-item">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 18.09c-.437-.099-.9-.12-1.348-.1h-.116a.8.8 0 0 1-.734-1.218A5.961 5.961 0 0 0 4.5 15.06a7.485 7.485 0 0 1-.5-3.06C4 7.444 8.03 3.75 13 3.75s9 3.694 9 8.25Z" />
              </svg>
              <span>{post.numComments.toLocaleString()} comments</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
