import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

function jsonResponse(body, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
}

describe('App integration', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows onboarding card when index is empty and seeds sample data on click', async () => {
    let seeded = false;
    const fetchMock = vi.fn((url) => {
      if (url === '/api/subreddits') {
        return jsonResponse(['programming', 'java']);
      }
      if (url === '/api/status') {
        return jsonResponse({
          redditApiConfigured: false,
          postgresPostCount: seeded ? 16 : 0,
          elasticsearchDocCount: seeded ? 16 : 0,
          trackedSubreddits: ['programming', 'java'],
        });
      }
      if (url === '/api/admin/seed') {
        seeded = true;
        return jsonResponse({ subreddit: '*', source: 'seed', fetchedCount: 16, indexedCount: 16, durationMs: 25 });
      }
      if (url.startsWith('/api/search')) {
        return jsonResponse(
          seeded
            ? {
                query: '',
                totalHits: 1,
                page: 0,
                size: 10,
                totalPages: 1,
                results: [
                  {
                    id: 't3_seed001',
                    subreddit: 'programming',
                    author: 'systems_scribe',
                    title: 'Understanding distributed systems consensus',
                    selftext: 'Raft vs Paxos.',
                    score: 642,
                    numComments: 118,
                    createdUtc: new Date().toISOString(),
                    permalink: 'https://www.reddit.com/r/programming/',
                  },
                ],
              }
            : { query: '', totalHits: 0, page: 0, size: 10, totalPages: 0, results: [] }
        );
      }
      return jsonResponse({});
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    expect(await screen.findByText('No posts are indexed yet')).toBeInTheDocument();

    const seedButtons = screen.getAllByRole('button', { name: 'Load sample data' });
    fireEvent.click(seedButtons[0]);

    expect(await screen.findByText('Understanding distributed systems consensus')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/seed',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('displays an error banner when /api/search fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url) => {
        if (url === '/api/subreddits') return jsonResponse(['programming']);
        if (url === '/api/status') {
          return jsonResponse({
            redditApiConfigured: false,
            postgresPostCount: 0,
            elasticsearchDocCount: 0,
            trackedSubreddits: ['programming'],
          });
        }
        return jsonResponse(
          { status: 503, error: 'Service Unavailable', message: 'Elasticsearch is unavailable' },
          503
        );
      })
    );

    render(<App />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Elasticsearch is unavailable');

    await waitFor(() => {
      expect(screen.getByText('Search unavailable')).toBeInTheDocument();
    });
  });
});
