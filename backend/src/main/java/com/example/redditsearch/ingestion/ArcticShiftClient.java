package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.ArcticShiftProperties;
import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.ingestion.RedditApiDtos.PostData;
import com.example.redditsearch.model.RedditPost;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Free, zero-credential client for the public Arctic Shift Reddit archive API
 * ({@code GET /api/posts/search}). Used automatically when Reddit OAuth credentials are not configured.
 */
@Component
@Slf4j
public class ArcticShiftClient {

    static final int MAX_PAGE_SIZE = 100;
    private static final long BASE_BACKOFF_MS = 1_000;
    private static final long MAX_BACKOFF_MS = 15_000;

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class SearchResponseDto {
        private List<PostData> data;
    }

    private final ArcticShiftProperties properties;
    private final RestClient restClient;
    private final RedditApiClient.Sleeper sleeper;

    @Autowired
    public ArcticShiftClient(ArcticShiftProperties properties, RedditApiConfig redditConfig,
                             RestClient.Builder restClientBuilder) {
        this(properties, redditConfig, restClientBuilder, Thread::sleep);
    }

    ArcticShiftClient(ArcticShiftProperties properties, RedditApiConfig redditConfig,
                      RestClient.Builder restClientBuilder, RedditApiClient.Sleeper sleeper) {
        this.properties = properties;
        this.sleeper = sleeper;
        String userAgent = StringUtils.hasText(redditConfig.getUserAgent())
                ? redditConfig.getUserAgent()
                : "RedditSearchEngine/0.1";
        this.restClient = restClientBuilder
                .baseUrl(properties.getBaseUrl())
                .defaultHeader("User-Agent", userAgent)
                .build();
    }

    public boolean isEnabled() {
        return properties.isEnabled();
    }

    /**
     * Fetches up to {@code limit} newest posts from {@code r/{subreddit}} via Arctic Shift,
     * stepping backward using {@code before} epoch timestamps when {@code limit > 100}.
     */
    public List<RedditPost> fetchNewPosts(String subreddit, int limit) {
        return fetchPosts(subreddit, null, limit);
    }

    /**
     * Fetches posts created within {@code timeFilter} (hour/day/week/month/year/all) via Arctic Shift.
     */
    public List<RedditPost> fetchRecentWindowPosts(String subreddit, String timeFilter, int limit) {
        String t = timeFilter == null ? "day" : timeFilter.trim().toLowerCase();
        if (!RedditApiClient.TOP_TIME_FILTERS.contains(t)) {
            throw new IllegalArgumentException("Invalid time filter '" + timeFilter
                    + "'. Allowed: " + RedditApiClient.TOP_TIME_FILTERS);
        }
        Long afterEpoch = switch (t) {
            case "hour" -> Instant.now().minus(Duration.ofHours(1)).getEpochSecond();
            case "day" -> Instant.now().minus(Duration.ofDays(1)).getEpochSecond();
            case "week" -> Instant.now().minus(Duration.ofDays(7)).getEpochSecond();
            case "month" -> Instant.now().minus(Duration.ofDays(30)).getEpochSecond();
            case "year" -> Instant.now().minus(Duration.ofDays(365)).getEpochSecond();
            default -> null;
        };
        return fetchPosts(subreddit, afterEpoch, limit);
    }

    private List<RedditPost> fetchPosts(String subreddit, Long afterEpoch, int limit) {
        String sub = RedditApiClient.validateSubreddit(subreddit);
        if (limit < 1 || limit > RedditApiClient.MAX_TOTAL) {
            throw new IllegalArgumentException("limit must be between 1 and " + RedditApiClient.MAX_TOTAL);
        }

        List<RedditPost> results = new ArrayList<>();
        Long beforeCursor = null;

        while (results.size() < limit) {
            int pageSize = Math.min(MAX_PAGE_SIZE, limit - results.size());
            Long currentBefore = beforeCursor;

            SearchResponseDto body = executeWithRetry("r/" + sub, () -> restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/api/posts/search")
                            .queryParam("subreddit", sub)
                            .queryParam("limit", pageSize)
                            .queryParam("sort", "desc")
                            .queryParamIfPresent("after", Optional.ofNullable(afterEpoch))
                            .queryParamIfPresent("before", Optional.ofNullable(currentBefore))
                            .build())
                    .retrieve()
                    .body(SearchResponseDto.class));

            if (body == null || body.getData() == null || body.getData().isEmpty()) {
                break;
            }

            long oldestEpoch = Long.MAX_VALUE;
            for (PostData item : body.getData()) {
                RedditPost mapped = mapItem(item, sub);
                if (mapped != null) {
                    results.add(mapped);
                    oldestEpoch = Math.min(oldestEpoch, mapped.getCreatedUtc().getEpochSecond());
                }
            }

            if (body.getData().size() < pageSize || oldestEpoch == Long.MAX_VALUE) {
                break;
            }
            beforeCursor = oldestEpoch;
        }

        log.info("Fetched {} posts for r/{} via free Arctic Shift API", results.size(), sub);
        return results;
    }

    private SearchResponseDto executeWithRetry(String description, java.util.function.Supplier<SearchResponseDto> call) {
        int attempt = 0;
        while (true) {
            try {
                return call.get();
            } catch (HttpStatusCodeException e) {
                int code = e.getStatusCode().value();
                // Arctic Shift returns 422 on transient query timeouts, 429 on throttle, 5xx on overload
                boolean retryable = code == 422 || code == 429 || e.getStatusCode().is5xxServerError();
                if (!retryable || attempt >= properties.getMaxRetries()) {
                    throw new RedditApiException("Arctic Shift request failed for " + description
                            + " (HTTP " + code + ")", e);
                }
                attempt = sleepAndIncrement(attempt, description, "HTTP " + code);
            } catch (ResourceAccessException e) {
                if (attempt >= properties.getMaxRetries()) {
                    throw new RedditApiException("Arctic Shift network error for " + description
                            + ": " + e.getMessage(), e);
                }
                attempt = sleepAndIncrement(attempt, description, "I/O error");
            }
        }
    }

    private int sleepAndIncrement(int attempt, String description, String reason) {
        long delay = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * (1L << Math.min(attempt, 6)));
        log.warn("Arctic Shift {} for {} - retry {}/{} in {} ms",
                reason, description, attempt + 1, properties.getMaxRetries(), delay);
        try {
            sleeper.sleep(delay);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            throw new RedditApiException("Interrupted while calling Arctic Shift API", ie);
        }
        return attempt + 1;
    }

    RedditPost mapItem(PostData data, String requestedSubreddit) {
        if (data == null) {
            return null;
        }
        String fullId = StringUtils.hasText(data.getName())
                ? data.getName()
                : (StringUtils.hasText(data.getId()) ? "t3_" + data.getId() : null);
        if (!StringUtils.hasText(fullId)) {
            return null;
        }

        Instant createdUtc = data.getCreatedUtc() != null
                ? Instant.ofEpochMilli((long) (data.getCreatedUtc() * 1000))
                : Instant.EPOCH;

        String subreddit = StringUtils.hasText(data.getSubreddit())
                ? data.getSubreddit().toLowerCase()
                : requestedSubreddit;

        String permalink = data.getPermalink();
        if (!StringUtils.hasText(permalink)) {
            String rawId = fullId.startsWith("t3_") ? fullId.substring(3) : fullId;
            permalink = "https://www.reddit.com/r/" + subreddit + "/comments/" + rawId + "/";
        } else if (!permalink.startsWith("http")) {
            permalink = "https://www.reddit.com" + permalink;
        }

        return RedditPost.builder()
                .id(fullId)
                .subreddit(subreddit)
                .title(data.getTitle() != null ? data.getTitle() : "")
                .selftext(data.getSelftext() != null ? data.getSelftext() : "")
                .author(data.getAuthor() != null ? data.getAuthor() : "[deleted]")
                .url(data.getUrl())
                .permalink(permalink)
                .score(data.getScore() != null ? data.getScore() : 0)
                .numComments(data.getNumComments() != null ? data.getNumComments() : 0)
                .createdUtc(createdUtc)
                .ingestedAt(Instant.now())
                .build();
    }
}
