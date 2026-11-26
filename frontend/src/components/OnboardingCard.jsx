export default function OnboardingCard({ onSeed, seeding = false, redditApiConfigured = false }) {
  return (
    <section className="surface-panel onboarding-card" aria-labelledby="onboarding-title">
      <h3 id="onboarding-title" className="onboarding-title">No posts are indexed yet</h3>
      <p className="onboarding-text">
        The Elasticsearch index is currently empty. Load the bundled dataset to test full-text ranking, multi-subreddit filters, and autocomplete immediately.
      </p>
      <button type="button" className="btn btn--primary" onClick={onSeed} disabled={seeding}>
        {seeding ? 'Loading sample data...' : 'Load sample data'}
      </button>
      <p className="onboarding-note">
        {redditApiConfigured
          ? 'Reddit API credentials are configured on the server; use the Sync buttons in the sidebar to pull live posts.'
          : 'You can also sync live subreddits directly from the sidebar using the free public archive source, or add approved Reddit OAuth credentials in .env.'}
      </p>
    </section>
  );
}
