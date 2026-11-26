package com.example.redditsearch.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * Scheduled ingestion settings, bound from {@code reddit.ingestion.*}.
 */
@Configuration
@ConfigurationProperties(prefix = "reddit.ingestion")
@Data
public class IngestionProperties {
    private boolean enabled = true;
    private long rateMs = 300_000;
    private long initialDelayMs = 10_000;
    private int limitPerSubreddit = 25;
}
