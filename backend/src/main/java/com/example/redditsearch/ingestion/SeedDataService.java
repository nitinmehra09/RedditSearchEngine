package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.AppProperties;
import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.indexing.ElasticsearchIndexer;
import com.example.redditsearch.model.RedditPost;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.InputStream;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Loads bundled sample posts so the app is usable without Reddit API access
 * (new Reddit apps need approval under the Responsible Builder Policy).
 * <p>
 * Timestamps are stored relative to "now" ({@code ageHours}) so recency ranking behaves realistically.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class SeedDataService implements ApplicationRunner {

    /** Shape of an entry in {@code seed/sample-posts.json}. */
    record SeedPost(String id, String subreddit, String title, String selftext, String author,
                    String url, Integer score, Integer numComments, Double ageHours) {
    }

    private final ResourceLoader resourceLoader;
    private final ObjectMapper objectMapper;
    private final AppProperties appProperties;
    private final RedditApiConfig redditApiConfig;
    private final IngestionService ingestionService;
    private final ElasticsearchIndexer elasticsearchIndexer;

    @Override
    public void run(ApplicationArguments args) {
        if (!appProperties.getSeed().isLoadIfEmpty() || redditApiConfig.isConfigured()) {
            return;
        }
        try {
            if (elasticsearchIndexer.count() > 0) {
                return;
            }
            IngestionResult result = loadSampleData();
            log.info("Search index was empty and Reddit API is not configured - loaded {} sample posts",
                    result.fetchedCount());
        } catch (Exception e) {
            log.warn("Skipping sample data load on startup: {}", e.getMessage());
        }
    }

    public IngestionResult loadSampleData() {
        long start = System.currentTimeMillis();
        List<RedditPost> posts = readSamplePosts();
        return ingestionService.persistAndIndex("*", "seed", posts, start);
    }

    List<RedditPost> readSamplePosts() {
        Resource resource = resourceLoader.getResource(appProperties.getSeed().getResource());
        try (InputStream in = resource.getInputStream()) {
            List<SeedPost> seeds = objectMapper.readValue(in, new TypeReference<>() {
            });
            Instant now = Instant.now();
            return seeds.stream().map(seed -> toPost(seed, now)).toList();
        } catch (IOException e) {
            throw new IllegalStateException("Could not read sample data from " + resource.getDescription(), e);
        }
    }

    private static RedditPost toPost(SeedPost seed, Instant now) {
        String subreddit = seed.subreddit().toLowerCase();
        long ageMinutes = (long) ((seed.ageHours() == null ? 1 : seed.ageHours()) * 60);
        return RedditPost.builder()
                .id(seed.id())
                .subreddit(subreddit)
                .title(seed.title())
                .selftext(seed.selftext() == null ? "" : seed.selftext())
                .author(seed.author())
                .url(seed.url())
                .permalink("https://www.reddit.com/r/" + subreddit + "/")
                .score(seed.score() == null ? 0 : seed.score())
                .numComments(seed.numComments() == null ? 0 : seed.numComments())
                .createdUtc(now.minus(Duration.ofMinutes(ageMinutes)))
                .ingestedAt(now)
                .build();
    }
}
