import { useEffect, useState } from 'react';
import { fetchPost } from '../api';
import { formatCount, redditUrl } from '../format';

const ExternalIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" style={{ width: '14px', height: '14px' }} aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 19.5l15-15m0 0H8.25m11.25 0v11.25" />
  </svg>
);

export default function PostModal({ postId, onClose }) {
  const [state, setState] = useState({ loading: true, post: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    fetchPost(postId, { signal: controller.signal })
      .then((post) => {
        if (!controller.signal.aborted) setState({ loading: false, post, error: null });
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        setState({ loading: false, post: null, error: err.message || 'Could not load post details.' });
      });
    return () => controller.abort();
  }, [postId]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const { loading, post, error } = state;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close modal">
          &times;
        </button>

        <div className="modal-body-content">
          {loading ? (
            <>
              <div className="skeleton skeleton-meta" />
              <div className="skeleton skeleton-title" />
              <div className="skeleton" style={{ height: '160px', width: '100%' }} />
            </>
          ) : post ? (
            <>
              <div className="result-meta">
                <span className="result-subreddit">r/{post.subreddit}</span>
                <span className="meta-sep" aria-hidden="true">/</span>
                <span className="result-author">u/{post.author}</span>
                <span className="meta-sep" aria-hidden="true">·</span>
                <span className="result-time">{post.createdUtc ? new Date(post.createdUtc).toLocaleString() : ''}</span>
              </div>

              <h2 className="modal-title">{post.title}</h2>

              {post.selftext ? (
                <div className="modal-body-text">{post.selftext}</div>
              ) : (
                <div className="modal-link-note">Link submission without body text.</div>
              )}

              {post.url && !post.url.includes('reddit.com') && (
                <div className="modal-external">
                  <span className="muted-text">External link</span>
                  <a href={post.url} target="_blank" rel="noopener noreferrer" className="btn btn--secondary">
                    <span>Open external URL</span>
                    <ExternalIcon />
                  </a>
                </div>
              )}

              <div className="modal-footer">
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

                <a
                  href={redditUrl(post.permalink)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn--primary modal-footer__action"
                >
                  <span>View on Reddit</span>
                  <ExternalIcon />
                </a>
              </div>
            </>
          ) : (
            <p className="muted-text">{error || 'Could not load post details.'}</p>
          )}
        </div>
      </div>
    </div>
  );
}
