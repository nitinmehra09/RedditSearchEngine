import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  buildSearchUrl,
  searchPosts,
  seedSampleData,
} from '../api';

describe('api client', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('builds /api/search URL with repeated subreddit parameters', () => {
    const url = buildSearchUrl({
      q: 'distributed systems',
      subreddits: ['programming', 'java'],
      sortBy: 'top',
      page: 2,
      size: 15,
    });
    expect(url).toBe(
      '/api/search?q=distributed+systems&subreddit=programming&subreddit=java&sortBy=top&page=2&size=15'
    );
  });

  it('propagates backend JSON error message on non-2xx responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          status: 400,
          error: 'Bad Request',
          message: 'size must be between 1 and 100',
        }),
      })
    );

    await expect(searchPosts({ q: 'test', size: 500 })).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      message: 'size must be between 1 and 100',
    });
  });

  it('wraps network failures in ApiError with status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(searchPosts({ q: 'test' })).rejects.toBeInstanceOf(ApiError);
  });

  it('sends X-Admin-Key header on admin endpoints when VITE_ADMIN_API_KEY is set', async () => {
    vi.stubEnv('VITE_ADMIN_API_KEY', 'secret-dev-key');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ fetchedCount: 16, indexedCount: 16 }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await seedSampleData();

    expect(fetchMock).toHaveBeenCalledWith('/api/admin/seed', {
      method: 'POST',
      headers: { 'X-Admin-Key': 'secret-dev-key' },
      signal: undefined,
    });
  });
});
