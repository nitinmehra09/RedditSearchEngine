package com.example.redditsearch.search;

import java.util.List;

/**
 * Operational status snapshot exposed at {@code GET /api/status}.
 */
public record StatusResponse(
        boolean redditApiConfigured,
        String ingestionSource,
        long postgresPostCount,
        long elasticsearchDocCount,
        List<String> trackedSubreddits
) {
}
