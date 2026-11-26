package com.example.redditsearch.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;

/**
 * Reddit API connection settings, bound from {@code reddit.api.*}.
 */
@Configuration
@ConfigurationProperties(prefix = "reddit.api")
@Data
public class RedditApiConfig {
    private String clientId;
    private String clientSecret;
    private String username;
    private String password;
    private String userAgent;
    private String authUrl;
    private String baseUrl;
    private List<String> trackedSubreddits = new ArrayList<>();
    /** Max retries for 429 / 5xx responses before giving up. */
    private int maxRetries = 3;

    /**
     * @return true when all credentials needed for the OAuth2 password grant are present.
     */
    public boolean isConfigured() {
        return StringUtils.hasText(clientId)
                && StringUtils.hasText(clientSecret)
                && StringUtils.hasText(username)
                && StringUtils.hasText(password);
    }

    /**
     * @return tracked subreddits trimmed, lower-cased and without blanks/duplicates.
     */
    public List<String> getNormalizedSubreddits() {
        if (trackedSubreddits == null) {
            return List.of();
        }
        return trackedSubreddits.stream()
                .filter(StringUtils::hasText)
                .map(s -> s.trim().toLowerCase())
                .distinct()
                .toList();
    }
}
