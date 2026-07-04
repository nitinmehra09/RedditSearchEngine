package com.example.redditsearch.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.List;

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
    private List<String> trackedSubreddits;
}
