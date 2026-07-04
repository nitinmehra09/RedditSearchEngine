package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.ingestion.RedditApiDtos.TokenResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import java.time.Instant;

@Service
@Slf4j
public class RedditAuthService {

    private final RedditApiConfig config;
    private final RestClient restClient;

    private String cachedToken;
    private Instant expiryTime;

    public RedditAuthService(RedditApiConfig config) {
        this.config = config;
        this.restClient = RestClient.builder()
                .baseUrl(config.getAuthUrl())
                .defaultHeader("User-Agent", config.getUserAgent())
                .build();
    }

    public synchronized String getAccessToken() {
        if (cachedToken != null && expiryTime != null && Instant.now().isBefore(expiryTime.minusSeconds(60))) {
            return cachedToken;
        }

        log.info("Reddit access token expired or missing. Fetching a new one...");
        fetchNewAccessToken();
        return cachedToken;
    }

    private void fetchNewAccessToken() {
        try {
            MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
            body.add("grant_type", "password");
            body.add("username", config.getUsername());
            body.add("password", config.getPassword());

            TokenResponse response = restClient.post()
                    .headers(headers -> headers.setBasicAuth(config.getClientId(), config.getClientSecret()))
                    .body(body)
                    .retrieve()
                    .body(TokenResponse.class);

            if (response != null && response.getAccessToken() != null) {
                this.cachedToken = response.getAccessToken();
                // If response does not have an expires_in, default to 3600 seconds (1 hour)
                long expiresIn = response.getExpiresIn() != null ? response.getExpiresIn() : 3600;
                this.expiryTime = Instant.now().plusSeconds(expiresIn);
                log.info("Successfully fetched new Reddit OAuth token. Expires in {} seconds.", expiresIn);
            } else {
                throw new IllegalStateException("Reddit token response was empty or invalid.");
            }
        } catch (Exception e) {
            log.error("Failed to authenticate with Reddit API", e);
            throw new RuntimeException("Reddit API authentication failed: " + e.getMessage(), e);
        }
    }
}

