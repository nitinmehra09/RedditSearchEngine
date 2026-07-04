package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.ingestion.RedditApiDtos.ChildNode;
import com.example.redditsearch.ingestion.RedditApiDtos.PostData;
import com.example.redditsearch.ingestion.RedditApiDtos.RedditListingResponse;
import com.example.redditsearch.model.RedditPost;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

@Component
@Slf4j
public class RedditApiClient {

    private final RedditApiConfig config;
    private final RedditAuthService authService;
    private final RestClient restClient;

    // Thread-safe tracking of current rate limits
    private final AtomicInteger rateLimitRemaining = new AtomicInteger(100);
    private final AtomicInteger rateLimitReset = new AtomicInteger(60);

    public RedditApiClient(RedditApiConfig config, RedditAuthService authService) {
        this.config = config;
        this.authService = authService;
        this.restClient = RestClient.builder()
                .baseUrl(config.getBaseUrl())
                .defaultHeader("User-Agent", config.getUserAgent())
                .build();
    }

    /**
     * Fetches the latest posts from a subreddit.
     *
     * @param subreddit Subreddit name (e.g., "programming")
     * @param limit Max number of posts to fetch (up to 100)
     * @return List of parsed RedditPost entities
     */
    public List<RedditPost> fetchNewPosts(String subreddit, int limit) {
        // Enforce basic pre-emptive sleep if rate limits are exhausted
        checkAndHandleRateLimit();

        String token = authService.getAccessToken();
        String path = String.format("/r/%s/new?limit=%d", subreddit, limit);

        log.info("Fetching new posts from r/{} (limit: {})", subreddit, limit);

        try {
            ResponseEntity<RedditListingResponse> responseEntity = restClient.get()
                    .uri(path)
                    .header("Authorization", "Bearer " + token)
                    .retrieve()
                    .toEntity(RedditListingResponse.class);

            // Parse and update rate limits from headers
            updateRateLimits(responseEntity);

            RedditListingResponse listing = responseEntity.getBody();
            if (listing == null || listing.getData() == null || listing.getData().getChildren() == null) {
                log.warn("Empty response received from Reddit API for subreddit r/{}", subreddit);
                return Collections.emptyList();
            }

            List<RedditPost> posts = new ArrayList<>();
            for (ChildNode child : listing.getData().getChildren()) {
                PostData data = child.getData();
                if (data != null) {
                    posts.add(convertToEntity(data, subreddit));
                }
            }

            log.info("Successfully fetched {} posts from r/{}", posts.size(), subreddit);
            return posts;

        } catch (Exception e) {
            log.error("Error calling Reddit API for r/{}", subreddit, e);
            throw new RuntimeException("Reddit API request failed: " + e.getMessage(), e);
        }
    }

    private void checkAndHandleRateLimit() {
        int remaining = rateLimitRemaining.get();
        if (remaining <= 2) {
            int resetSeconds = rateLimitReset.get();
            log.warn("Reddit API rate limits almost exhausted (remaining: {}). Sleeping for {} seconds.", remaining, resetSeconds);
            try {
                Thread.sleep((resetSeconds + 1) * 1000L);
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
            }
        }
    }

    private void updateRateLimits(ResponseEntity<?> response) {
        try {
            String remainingHeader = response.getHeaders().getFirst("x-ratelimit-remaining");
            String resetHeader = response.getHeaders().getFirst("x-ratelimit-reset");
            String usedHeader = response.getHeaders().getFirst("x-ratelimit-used");

            log.debug("Reddit API limits: Used={}, Remaining={}, Reset={}s", usedHeader, remainingHeader, resetHeader);

            if (remainingHeader != null) {
                // Parse double then cast to int, because Reddit may return decimals e.g., 99.0
                int remainingVal = (int) Double.parseDouble(remainingHeader);
                rateLimitRemaining.set(remainingVal);
            }
            if (resetHeader != null) {
                int resetVal = (int) Double.parseDouble(resetHeader);
                rateLimitReset.set(resetVal);
            }
        } catch (Exception e) {
            log.warn("Failed to parse Reddit API rate limit headers", e);
        }
    }

    private RedditPost convertToEntity(PostData data, String subreddit) {
        Instant createdUtc = Instant.EPOCH;
        if (data.getCreatedUtc() != null) {
            createdUtc = Instant.ofEpochMilli((long) (data.getCreatedUtc() * 1000));
        }

        // Reddit permalinks are relative, e.g. "/r/programming/comments/abc123/..."
        String fullPermalink = data.getPermalink();
        if (fullPermalink != null && !fullPermalink.startsWith("http")) {
            fullPermalink = "https://www.reddit.com" + fullPermalink;
        }

        return RedditPost.builder()
                .id(data.getName()) // Use full name (e.g. t3_abc123) as primary key
                .subreddit(subreddit.toLowerCase())
                .title(data.getTitle())
                .selftext(data.getSelftext())
                .author(data.getAuthor())
                .url(data.getUrl())
                .permalink(fullPermalink)
                .score(data.getScore() != null ? data.getScore() : 0)
                .numComments(data.getNumComments() != null ? data.getNumComments() : 0)
                .createdUtc(createdUtc)
                .ingestedAt(Instant.now())
                .build();
    }
}

