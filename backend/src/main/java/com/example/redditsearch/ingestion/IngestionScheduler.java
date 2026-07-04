package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.indexing.ElasticsearchIndexer;
import com.example.redditsearch.model.RedditPost;
import com.example.redditsearch.repository.RedditPostRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class IngestionScheduler {

    private final RedditApiConfig config;
    private final RedditApiClient redditApiClient;
    private final RedditPostRepository postRepository;
    private final ElasticsearchIndexer elasticsearchIndexer;

    /**
     * Periodically runs the ingestion process for all tracked subreddits.
     * Rate is configurable in application.yml, defaulting to 5 minutes (300000ms).
     */
    @Scheduled(fixedRateString = "${reddit.scheduler.rate:300000}")
    public void runScheduledIngestion() {
        List<String> subreddits = config.getTrackedSubreddits();
        if (subreddits == null || subreddits.isEmpty()) {
            log.warn("No subreddits configured for ingestion.");
            return;
        }

        log.info("Starting scheduled ingestion for subreddits: {}", subreddits);
        for (String subreddit : subreddits) {
            try {
                ingestSubreddit(subreddit, 25);
            } catch (Exception e) {
                log.error("Scheduled ingestion failed for subreddit r/{}", subreddit, e);
                // Continue to next subreddit
            }
        }
        log.info("Scheduled ingestion run completed.");
    }

    /**
     * Ingests posts for a specific subreddit and synchronizes them to PostgreSQL and Elasticsearch.
     *
     * @param subreddit The subreddit to ingest
     * @param limit     The number of posts to fetch
     * @return List of ingested posts
     */
    public List<RedditPost> ingestSubreddit(String subreddit, int limit) {
        log.info("Triggered ingestion for r/{} (limit: {})", subreddit, limit);
        List<RedditPost> posts = redditApiClient.fetchNewPosts(subreddit, limit);

        if (!posts.isEmpty()) {
            // 1. Save to PostgreSQL (Upsert to prevent duplicates and update scores)
            postRepository.upsertAll(posts);
            log.info("Saved {} posts from r/{} to database", posts.size(), subreddit);

            // 2. Synchronize to Elasticsearch
            try {
                elasticsearchIndexer.indexPosts(posts);
                log.info("Indexed {} posts from r/{} to Elasticsearch", posts.size(), subreddit);
            } catch (Exception e) {
                log.error("Failed to index posts from r/{} to Elasticsearch. Postgres storage is intact.", subreddit, e);
            }
        } else {
            log.info("No posts fetched for r/{}", subreddit);
        }

        return posts;
    }
}

