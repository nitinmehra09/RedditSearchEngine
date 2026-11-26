package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.IngestionProperties;
import com.example.redditsearch.config.RedditApiConfig;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class IngestionSchedulerTest {

    @Test
    void skipsWithoutErrorWhenNoLiveIngestionSourceIsAvailable() {
        RedditApiConfig config = new RedditApiConfig();
        config.setTrackedSubreddits(List.of("programming"));
        IngestionProperties props = new IngestionProperties();
        IngestionService ingestionService = Mockito.mock(IngestionService.class);
        when(ingestionService.isLiveIngestionAvailable()).thenReturn(false);

        IngestionScheduler scheduler = new IngestionScheduler(config, props, ingestionService);
        List<IngestionResult> results = scheduler.runScheduledIngestion();

        assertTrue(results.isEmpty());
        verify(ingestionService, never()).ingestNew(anyString(), anyInt());
    }

    @Test
    void continuesAcrossSubredditsWhenOneFails() {
        RedditApiConfig config = new RedditApiConfig();
        config.setTrackedSubreddits(List.of("programming", "java"));

        IngestionProperties props = new IngestionProperties();
        props.setLimitPerSubreddit(10);

        IngestionService ingestionService = Mockito.mock(IngestionService.class);
        when(ingestionService.isLiveIngestionAvailable()).thenReturn(true);
        when(ingestionService.activeSourceName()).thenReturn("arctic-shift");
        when(ingestionService.ingestNew("programming", 10))
                .thenThrow(new RedditApiException("rate limit"));
        when(ingestionService.ingestNew("java", 10))
                .thenReturn(new IngestionResult("java", "arctic-shift:new", 10, 10, 50));

        IngestionScheduler scheduler = new IngestionScheduler(config, props, ingestionService);
        List<IngestionResult> results = scheduler.runScheduledIngestion();

        assertEquals(1, results.size());
        assertEquals("java", results.get(0).subreddit());
    }
}
