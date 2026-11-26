package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.indexing.ElasticsearchIndexer;
import com.example.redditsearch.model.RedditPost;
import com.example.redditsearch.repository.RedditPostRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Pulls posts from Reddit (via official OAuth2 when configured, or free Arctic Shift public archive otherwise),
 * upserts them into Postgres (system of record), then syncs them into Elasticsearch.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class IngestionService {

    private final RedditApiConfig redditApiConfig;
    private final RedditApiClient redditApiClient;
    private final ArcticShiftClient arcticShiftClient;
    private final RedditPostRepository postRepository;
    private final ElasticsearchIndexer elasticsearchIndexer;

    /**
     * @return {@code "reddit-oauth"}, {@code "arctic-shift"}, or {@code "none"}
     */
    public String activeSourceName() {
        if (redditApiConfig.isConfigured()) {
            return "reddit-oauth";
        }
        if (arcticShiftClient.isEnabled()) {
            return "arctic-shift";
        }
        return "none";
    }

    public boolean isLiveIngestionAvailable() {
        return !"none".equals(activeSourceName());
    }

    public IngestionResult ingestNew(String subreddit, int limit) {
        long start = System.currentTimeMillis();
        if (redditApiConfig.isConfigured()) {
            List<RedditPost> posts = redditApiClient.fetchNewPosts(subreddit, limit);
            return persistAndIndex(subreddit, "new", posts, start);
        }
        if (arcticShiftClient.isEnabled()) {
            List<RedditPost> posts = arcticShiftClient.fetchNewPosts(subreddit, limit);
            return persistAndIndex(subreddit, "arctic-shift:new", posts, start);
        }
        throw new RedditApiException("No live ingestion source is enabled. Set REDDIT_* credentials or enable "
                + "reddit.arctic-shift.enabled=true.");
    }

    public IngestionResult backfillTop(String subreddit, String timeFilter, int limit) {
        long start = System.currentTimeMillis();
        if (redditApiConfig.isConfigured()) {
            List<RedditPost> posts = redditApiClient.fetchTopPosts(subreddit, timeFilter, limit);
            return persistAndIndex(subreddit, "top:" + timeFilter, posts, start);
        }
        if (arcticShiftClient.isEnabled()) {
            List<RedditPost> posts = arcticShiftClient.fetchRecentWindowPosts(subreddit, timeFilter, limit);
            return persistAndIndex(subreddit, "arctic-shift:" + timeFilter, posts, start);
        }
        throw new RedditApiException("No live ingestion source is enabled.");
    }

    public IngestionResult persistAndIndex(String subreddit, String source, List<RedditPost> posts, long startMillis) {
        String sub = subreddit == null ? "*" : subreddit.trim().toLowerCase();
        if (posts == null || posts.isEmpty()) {
            log.info("No posts fetched for r/{} ({})", sub, source);
            return new IngestionResult(sub, source, 0, 0, System.currentTimeMillis() - startMillis);
        }

        postRepository.upsertAll(posts);
        log.info("Upserted {} posts from r/{} ({}) into Postgres", posts.size(), sub, source);

        int indexed = 0;
        try {
            elasticsearchIndexer.indexPosts(posts);
            indexed = posts.size();
        } catch (Exception e) {
            log.error("Failed to index posts from r/{} into Elasticsearch. Postgres storage is intact.", sub, e);
        }
        return new IngestionResult(sub, source, posts.size(), indexed, System.currentTimeMillis() - startMillis);
    }
}
