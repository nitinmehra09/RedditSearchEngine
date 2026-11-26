package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.ingestion.RedditApiDtos.TokenResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Clock;
import java.time.Instant;

/**
 * Obtains and caches a Reddit OAuth2 bearer token using the "password" grant (script apps).
 */
@Service
@Slf4j
public class RedditAuthService {

    private static final long REFRESH_SKEW_SECONDS = 60;

    private final RedditApiConfig config;
    private final RestClient restClient;
    private final Clock clock;

    private String cachedToken;
    private Instant expiryTime;

    @org.springframework.beans.factory.annotation.Autowired
    public RedditAuthService(RedditApiConfig config, RestClient.Builder restClientBuilder) {
        this(config, restClientBuilder, Clock.systemUTC());
    }

    RedditAuthService(RedditApiConfig config, RestClient.Builder restClientBuilder, Clock clock) {
        this.config = config;
        this.clock = clock;
        this.restClient = restClientBuilder
                .defaultHeader("User-Agent", config.getUserAgent())
                .build();
    }

    public synchronized String getAccessToken() {
        if (!config.isConfigured()) {
            throw new RedditApiException("Reddit API credentials are not configured. Set REDDIT_CLIENT_ID, "
                    + "REDDIT_CLIENT_SECRET, REDDIT_USERNAME and REDDIT_PASSWORD (or load sample data instead).");
        }
        if (cachedToken != null && expiryTime != null
                && clock.instant().isBefore(expiryTime.minusSeconds(REFRESH_SKEW_SECONDS))) {
            return cachedToken;
        }
        log.info("Reddit access token expired or missing. Fetching a new one...");
        fetchNewAccessToken();
        return cachedToken;
    }

    /** Forces the next {@link #getAccessToken()} call to fetch a fresh token (e.g. after a 401). */
    public synchronized void invalidateToken() {
        cachedToken = null;
        expiryTime = null;
    }

    private void fetchNewAccessToken() {
        MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
        body.add("grant_type", "password");
        body.add("username", config.getUsername());
        body.add("password", config.getPassword());

        TokenResponse response;
        try {
            response = restClient.post()
                    .uri(config.getAuthUrl())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .headers(headers -> headers.setBasicAuth(config.getClientId(), config.getClientSecret()))
                    .body(body)
                    .retrieve()
                    .body(TokenResponse.class);
        } catch (HttpStatusCodeException e) {
            String hint = e.getStatusCode().value() == 401
                    ? "invalid client id/secret"
                    : "HTTP " + e.getStatusCode().value();
            throw new RedditApiException("Reddit API authentication failed: " + hint, e);
        } catch (RestClientException e) {
            throw new RedditApiException("Reddit API authentication failed: " + e.getMessage(), e);
        }

        if (response == null || response.getAccessToken() == null) {
            String reason = response != null && response.getError() != null
                    ? response.getError() + " (check username/password, and that the app is approved)"
                    : "empty token response";
            throw new RedditApiException("Reddit API authentication failed: " + reason);
        }

        this.cachedToken = response.getAccessToken();
        long expiresIn = response.getExpiresIn() != null ? response.getExpiresIn() : 3600;
        this.expiryTime = clock.instant().plusSeconds(expiresIn);
        log.info("Fetched new Reddit OAuth token. Expires in {} seconds.", expiresIn);
    }
}
