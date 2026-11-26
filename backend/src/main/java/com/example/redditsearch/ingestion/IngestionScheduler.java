package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.IngestionProperties;
import com.example.redditsearch.config.RedditApiConfig;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Periodically ingests the latest posts of every tracked subreddit using the active live source
 * (Reddit OAuth2 if configured, otherwise the free Arctic Shift public archive).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class IngestionScheduler {

    private final RedditApiConfig config;
    private final IngestionProperties properties;
    private final IngestionService ingestionService;
    private final AtomicBoolean warnedUnconfigured = new AtomicBoolean(false);

    @Scheduled(fixedRateString = "${reddit.ingestion.rate-ms:300000}",
            initialDelayString = "${reddit.ingestion.initial-delay-ms:3000}")
    public List<IngestionResult> runScheduledIngestion() {
        if (!properties.isEnabled()) {
            return List.of();
        }
        if (!config.isConfigured() && !ingestionService.isLiveIngestionAvailable()) {
            if (warnedUnconfigured.compareAndSet(false, true)) {
                log.warn("No live ingestion source enabled - scheduled ingestion is skipped.");
            }
            return List.of();
        }

        List<String> subreddits = config.getNormalizedSubreddits();
        if (subreddits.isEmpty()) {
            log.warn("No subreddits configured for ingestion.");
            return List.of();
        }

        log.info("Starting scheduled ingestion (source={}) for subreddits: {}",
                ingestionService.activeSourceName(), subreddits);
        List<IngestionResult> results = new ArrayList<>();
        for (String subreddit : subreddits) {
            try {
                results.add(ingestionService.ingestNew(subreddit, properties.getLimitPerSubreddit()));
            } catch (Exception e) {
                log.error("Scheduled ingestion failed for r/{}: {}", subreddit, e.getMessage());
            }
        }
        log.info("Scheduled ingestion run completed: {}/{} subreddits succeeded", results.size(), subreddits.size());
        return results;
    }
}
