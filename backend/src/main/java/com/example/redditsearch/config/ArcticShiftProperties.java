package com.example.redditsearch.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * Settings for the free, unauthenticated Arctic Shift public Reddit archive API,
 * bound from {@code reddit.arctic-shift.*}.
 */
@Configuration
@ConfigurationProperties(prefix = "reddit.arctic-shift")
@Data
public class ArcticShiftProperties {
    private boolean enabled = true;
    private String baseUrl = "https://arctic-shift.photon-reddit.com";
    private int maxRetries = 3;
}
