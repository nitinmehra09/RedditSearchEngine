// Thin wrapper around the backend REST API.
// Every function throws an Error (ApiError) carrying the backend's `message`
// field when the server responds with a non-2xx status.

const NETWORK_ERROR_MESSAGE = 'Unable to reach the search server. Is the backend running?';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function extractErrorMessage(response) {
  const fallback = `Request failed (HTTP ${response.status})`;
  try {
    const body = await response.json();
    if (body && typeof body.message === 'string' && body.message.trim()) return body.message;
    if (body && typeof body.error === 'string' && body.error.trim()) return body.error;
  } catch {
    // Body was empty or not JSON; fall through to the generic message.
  }
  return fallback;
}

async function request(url, { method = 'GET', headers = {}, signal } = {}) {
  let response;
  try {
    response = await fetch(url, { method, headers, signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(NETWORK_ERROR_MESSAGE, 0);
  }

  if (!response.ok) {
    throw new ApiError(await extractErrorMessage(response), response.status);
  }
  if (response.status === 204) return null;
  return response.json();
}

function adminHeaders() {
  const key = import.meta.env.VITE_ADMIN_API_KEY;
  return key ? { 'X-Admin-Key': key } : {};
}

export function buildSearchUrl({ q = '', subreddits = [], sortBy = 'relevance', page = 0, size = 10 } = {}) {
  const params = new URLSearchParams();
  params.set('q', q);
  for (const sub of subreddits) params.append('subreddit', sub);
  params.set('sortBy', sortBy);
  params.set('page', String(page));
  params.set('size', String(size));
  return `/api/search?${params.toString()}`;
}

export function searchPosts(params, { signal } = {}) {
  return request(buildSearchUrl(params), { signal });
}

export function fetchAutocomplete(prefix, { signal } = {}) {
  return request(`/api/autocomplete?prefix=${encodeURIComponent(prefix)}`, { signal });
}

export function fetchPopularQueries(prefix, { signal } = {}) {
  return request(`/api/autocomplete/queries?prefix=${encodeURIComponent(prefix)}`, { signal });
}

export function fetchSubreddits({ signal } = {}) {
  return request('/api/subreddits', { signal });
}

export function fetchPost(id, { signal } = {}) {
  return request(`/api/posts/${encodeURIComponent(id)}`, { signal });
}

export function fetchStatus({ signal } = {}) {
  return request('/api/status', { signal });
}

export function triggerIngest(subreddit, limit = 25) {
  return request(`/api/admin/ingest/${encodeURIComponent(subreddit)}?limit=${limit}`, {
    method: 'POST',
    headers: adminHeaders(),
  });
}

export function seedSampleData() {
  return request('/api/admin/seed', { method: 'POST', headers: adminHeaders() });
}

export function reindex() {
  return request('/api/admin/reindex', { method: 'POST', headers: adminHeaders() });
}
