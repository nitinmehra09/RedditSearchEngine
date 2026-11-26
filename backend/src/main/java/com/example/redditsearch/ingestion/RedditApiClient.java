package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.ingestion.RedditApiDtos.ChildNode;
import com.example.redditsearch.ingestion.RedditApiDtos.PostData;
import com.example.redditsearch.ingestion.RedditApiDtos.RedditListingResponse;
import com.example.redditsearch.model.RedditPost;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Pattern;

/**
 * Typed client for Reddit listing endpoints ({@code /r/{sub}/new}, {@code /r/{sub}/top}).
 * <p>
 * Features: OAuth bearer auth, {@code after}-cursor pagination, pre-emptive throttling from
 * {@code x-ratelimit-*} headers, exponential backoff on 429/5xx/IO errors, and one token refresh on 401.
 */
@Component
@Slf4j
public class RedditApiClient {

    static final int MAX_PAGE_SIZE = 100;
    /** Reddit listings never return more than ~1000 items. */
    static final int MAX_TOTAL = 1000;
    private static final long BASE_BACKOFF_MS = 1_000;
    private static final long MAX_BACKOFF_MS = 30_000;
    private static final Pattern SUBREDDIT_NAME = Pattern.compile("^[A-Za-z0-9_]{2,21}$");
    public static final Set<String> TOP_TIME_FILTERS = Set.of("hour", "day", "week", "month", "year", "all");

    @FunctionalInterface
    interface Sleeper {
        void sleep(long millis) throws InterruptedException;
    }

    /** One page of a listing plus the cursor for the next page (null when exhausted). */
    public record ListingPage(List<RedditPost> posts, String after) {
    }

    private final RedditApiConfig config;
    private final RedditAuthService authService;
    private final RestClient restClient;
    private final Sleeper sleeper;

    private final AtomicInteger rateLimitRemaining = new AtomicInteger(100);
    private final AtomicInteger rateLimitReset = new AtomicInteger(60);

    @Autowired
    public RedditApiClient(RedditApiConfig config, RedditAuthService authService, RestClient.Builder restClientBuilder) {
        this(config, authService, restClientBuilder, Thread::sleep);
    }

    RedditApiClient(RedditApiConfig config, RedditAuthService authService,
                    RestClient.Builder restClientBuilder, Sleeper sleeper) {
        this.config = config;
        this.authService = authService;
        this.sleeper = sleeper;
        this.restClient = restClientBuilder
                .baseUrl(config.getBaseUrl())
                .defaultHeader("User-Agent", config.getUserAgent())
                .build();
    }

    /** Fetches up to {@code limit} newest posts, following the {@code after} cursor across pages. */
    public List<RedditPost> fetchNewPosts(String subreddit, int limit) {
        return fetchPaged(subreddit, "new", null, limit);
    }

    /** Fetches up to {@code limit} top posts for a time window (hour/day/week/month/year/all) - used for backfill. */
    public List<RedditPost> fetchTopPosts(String subreddit, String timeFilter, int limit) {
        String t = timeFilter == null ? "day" : timeFilter.trim().toLowerCase();
        if (!TOP_TIME_FILTERS.contains(t)) {
            throw new IllegalArgumentException("Invalid time filter '" + timeFilter + "'. Allowed: " + TOP_TIME_FILTERS);
        }
        return fetchPaged(subreddit, "top", t, limit);
    }

    private List<RedditPost> fetchPaged(String subreddit, String listing, String timeFilter, int limit) {
        if (limit < 1 || limit > MAX_TOTAL) {
            throw new IllegalArgumentException("limit must be between 1 and " + MAX_TOTAL);
        }
        List<RedditPost> posts = new ArrayList<>();
        String after = null;
        while (posts.size() < limit) {
            ListingPage page = fetchListingPage(subreddit, listing, timeFilter, limit - posts.size(), after);
            posts.addAll(page.posts());
            after = page.after();
            if (after == null || page.posts().isEmpty()) {
                break;
            }
        }
        log.info("Fetched {} posts from r/{}/{}", posts.size(), subreddit, listing);
        return posts;
    }

    /** Fetches a single page (max 100 items) of a listing. */
    public ListingPage fetchListingPage(String subreddit, String listing, String timeFilter, int limit, String after) {
        String sub = validateSubreddit(subreddit);
        int pageSize = Math.max(1, Math.min(limit, MAX_PAGE_SIZE));
        String description = "r/" + sub + "/" + listing;

        RedditListingResponse listingResponse = executeWithRetry(description, token -> restClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/r/{sub}/{listing}")
                        .queryParam("limit", pageSize)
                        .queryParam("raw_json", 1)
                        .queryParamIfPresent("t", Optional.ofNullable(timeFilter))
                        .queryParamIfPresent("after", Optional.ofNullable(after))
                        .build(sub, listing))
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .retrieve()
                .toEntity(RedditListingResponse.class));

        if (listingResponse == null || listingResponse.getData() == null
                || listingResponse.getData().getChildren() == null) {
            log.warn("Empty response received from Reddit API for {}", description);
            return new ListingPage(List.of(), null);
        }

        List<RedditPost> posts = new ArrayList<>();
        for (ChildNode child : listingResponse.getData().getChildren()) {
            boolean isPost = child.getKind() == null || "t3".equals(child.getKind());
            if (isPost && child.getData() != null && child.getData().getName() != null) {
                posts.add(convertToEntity(child.getData(), sub));
            }
        }
        return new ListingPage(posts, listingResponse.getData().getAfter());
    }

    @FunctionalInterface
    private interface AuthorizedCall {
        ResponseEntity<RedditListingResponse> execute(String token);
    }

    private RedditListingResponse executeWithRetry(String description, AuthorizedCall call) {
        int attempt = 0;
        boolean tokenRefreshed = false;
        while (true) {
            throttleIfNeeded();
            String token = authService.getAccessToken();
            try {
                ResponseEntity<RedditListingResponse> response = call.execute(token);
                updateRateLimits(response.getHeaders());
                return response.getBody();
            } catch (HttpClientErrorException.Unauthorized e) {
                if (tokenRefreshed) {
                    throw new RedditApiException("Reddit rejected the access token for " + description, e);
                }
                log.warn("Reddit returned 401 for {}; refreshing token and retrying once", description);
                authService.invalidateToken();
                tokenRefreshed = true;
            } catch (HttpStatusCodeException e) {
                int status = e.getStatusCode().value();
                boolean retryable = status == 429 || e.getStatusCode().is5xxServerError();
                if (!retryable) {
                    throw new RedditApiException(describeNonRetryable(status, description), e);
                }
                attempt = backoffOrFail(attempt, description, "HTTP " + status, e.getResponseHeaders(), e);
            } catch (ResourceAccessException e) {
                attempt = backoffOrFail(attempt, description, "I/O error: " + e.getMessage(), null, e);
            }
        }
    }

    private int backoffOrFail(int attempt, String description, String reason, HttpHeaders headers, Exception cause) {
        if (attempt >= config.getMaxRetries()) {
            throw new RedditApiException("Reddit API request for " + description + " failed after "
                    + attempt + " retries (" + reason + ")", cause);
        }
        long delay = computeBackoffMillis(attempt, headers);
        log.warn("Reddit API {} for {} - retry {}/{} in {} ms", reason, description,
                attempt + 1, config.getMaxRetries(), delay);
        sleep(delay);
        return attempt + 1;
    }

    /** Honors Retry-After / x-ratelimit-reset when present, otherwise exponential backoff (1s, 2s, 4s ... max 30s). */
    long computeBackoffMillis(int attempt, HttpHeaders headers) {
        if (headers != null) {
            Long seconds = parseSeconds(headers.getFirst(HttpHeaders.RETRY_AFTER));
            if (seconds == null) {
                seconds = parseSeconds(headers.getFirst("x-ratelimit-reset"));
            }
            if (seconds != null) {
                return Math.min(MAX_BACKOFF_MS * 2, Math.max(0, seconds) * 1000L);
            }
        }
        return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * (1L << Math.min(attempt, 10)));
    }

    private static String describeNonRetryable(int status, String description) {
        return switch (status) {
            case 403 -> "Reddit denied access to " + description
                    + " (private/quarantined subreddit, or API access not approved)";
            case 404 -> "Subreddit not found: " + description;
            default -> "Reddit API request for " + description + " failed with HTTP " + status;
        };
    }

    private void throttleIfNeeded() {
        int remaining = rateLimitRemaining.get();
        if (remaining <= 2) {
            int resetSeconds = rateLimitReset.get();
            log.warn("Reddit API rate limit almost exhausted (remaining: {}). Sleeping {} s.", remaining, resetSeconds);
            sleep((resetSeconds + 1) * 1000L);
            rateLimitRemaining.set(100);
        }
    }

    private void sleep(long millis) {
        try {
            sleeper.sleep(millis);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            throw new RedditApiException("Interrupted while waiting to call the Reddit API", ie);
        }
    }

    void updateRateLimits(HttpHeaders headers) {
        Long remaining = parseSeconds(headers.getFirst("x-ratelimit-remaining"));
        Long reset = parseSeconds(headers.getFirst("x-ratelimit-reset"));
        log.debug("Reddit API limits: used={}, remaining={}, reset={}s",
                headers.getFirst("x-ratelimit-used"), remaining, reset);
        if (remaining != null) {
            rateLimitRemaining.set(remaining.intValue());
        }
        if (reset != null) {
            rateLimitReset.set(reset.intValue());
        }
    }

    int getRateLimitRemaining() {
        return rateLimitRemaining.get();
    }

    /** Reddit sends decimals such as "99.0", so parse as double. */
    private static Long parseSeconds(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            return (long) Double.parseDouble(value.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    static String validateSubreddit(String subreddit) {
        if (subreddit == null || !SUBREDDIT_NAME.matcher(subreddit.trim()).matches()) {
            throw new IllegalArgumentException("Invalid subreddit name: '" + subreddit + "'");
        }
        return subreddit.trim().toLowerCase();
    }

    RedditPost convertToEntity(PostData data, String requestedSubreddit) {
        Instant createdUtc = Instant.EPOCH;
        if (data.getCreatedUtc() != null) {
            createdUtc = Instant.ofEpochMilli((long) (data.getCreatedUtc() * 1000));
        }

        // Reddit permalinks are relative, e.g. "/r/programming/comments/abc123/..."
        String fullPermalink = data.getPermalink();
        if (fullPermalink != null && !fullPermalink.startsWith("http")) {
            fullPermalink = "https://www.reddit.com" + fullPermalink;
        }

        String subreddit = StringUtils.hasText(data.getSubreddit()) ? data.getSubreddit() : requestedSubreddit;

        return RedditPost.builder()
                .id(data.getName()) // Full name (e.g. t3_abc123) as primary key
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
