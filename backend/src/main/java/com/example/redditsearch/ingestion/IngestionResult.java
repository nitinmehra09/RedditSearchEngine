package com.example.redditsearch.ingestion;

/**
 * Summary of one ingestion run (live Reddit fetch, backfill, or sample-data seed).
 *
 * @param source "new", "top:&lt;t&gt;" or "seed"
 */
public record IngestionResult(String subreddit, String source, int fetchedCount, int indexedCount, long durationMs) {
}
