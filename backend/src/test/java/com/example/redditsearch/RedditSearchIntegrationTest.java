package com.example.redditsearch;

import com.example.redditsearch.model.RedditPost;
import com.example.redditsearch.repository.RedditPostRepository;
import com.example.redditsearch.search.SearchResponse;
import com.example.redditsearch.search.StatusResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.elasticsearch.ElasticsearchContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "reddit.ingestion.enabled=false",
                "app.seed.load-if-empty=true"
        }
)
@Testcontainers(disabledWithoutDocker = true)
class RedditSearchIntegrationTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:15-alpine");

    @Container
    @ServiceConnection
    static final ElasticsearchContainer ELASTICSEARCH = new ElasticsearchContainer(
            "docker.elastic.co/elasticsearch/elasticsearch:8.13.4")
            .withEnv("xpack.security.enabled", "false");

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private RedditPostRepository postRepository;

    @Test
    void endToEndSeedSearchZeroScoreRankingAutocompleteUpsertAndReindex() {
        // 1. Startup runner seeded all 16 bundled sample posts into Postgres & Elasticsearch
        ResponseEntity<StatusResponse> statusRes = restTemplate.getForEntity("/api/status", StatusResponse.class);
        assertEquals(HttpStatus.OK, statusRes.getStatusCode());
        assertNotNull(statusRes.getBody());
        assertEquals(16L, statusRes.getBody().postgresPostCount());
        assertEquals(16L, statusRes.getBody().elasticsearchDocCount());

        // 2. Zero-upvote post (t3_seed003, score=0) ranks cleanly for "OpenTelemetry" (verifies log2p fix)
        ResponseEntity<SearchResponse> zeroScoreSearch = restTemplate.getForEntity(
                "/api/search?q=OpenTelemetry", SearchResponse.class);
        assertEquals(HttpStatus.OK, zeroScoreSearch.getStatusCode());
        assertNotNull(zeroScoreSearch.getBody());
        assertTrue(zeroScoreSearch.getBody().getTotalHits() >= 1);
        assertEquals("t3_seed003", zeroScoreSearch.getBody().getResults().get(0).getId());
        assertEquals(0, zeroScoreSearch.getBody().getResults().get(0).getScore());

        // 3. Multi-subreddit filter restricts hits to requested subreddits
        ResponseEntity<SearchResponse> filtered = restTemplate.getForEntity(
                "/api/search?q=&subreddit=java&subreddit=springboot&sortBy=top&size=20",
                SearchResponse.class);
        assertEquals(HttpStatus.OK, filtered.getStatusCode());
        assertNotNull(filtered.getBody());
        assertEquals(8L, filtered.getBody().getTotalHits());
        Set<String> returnedSubs = filtered.getBody().getResults().stream()
                .map(d -> d.getSubreddit())
                .collect(Collectors.toSet());
        assertEquals(Set.of("java", "springboot"), returnedSubs);

        // 4. Autocomplete over search_as_you_type + popular queries Trie
        ResponseEntity<List<String>> titleSuggestions = restTemplate.exchange(
                "/api/autocomplete?prefix=distributed",
                HttpMethod.GET, null, new ParameterizedTypeReference<>() {});
        assertEquals(HttpStatus.OK, titleSuggestions.getStatusCode());
        assertFalse(titleSuggestions.getBody().isEmpty());

        ResponseEntity<List<String>> querySuggestions = restTemplate.exchange(
                "/api/autocomplete/queries?prefix=open",
                HttpMethod.GET, null, new ParameterizedTypeReference<>() {});
        assertEquals(HttpStatus.OK, querySuggestions.getStatusCode());
        assertEquals(List.of("opentelemetry"), querySuggestions.getBody());

        // 5. Upsert updates existing row in Postgres without creating duplicates, and reindex syncs it to ES
        RedditPost updated = RedditPost.builder()
                .id("t3_seed003")
                .subreddit("programming")
                .title("Zero-upvote brand new post on distributed tracing with OpenTelemetry")
                .selftext("Updated body")
                .author("fresh_poster")
                .permalink("https://www.reddit.com/r/programming/")
                .score(99)
                .numComments(14)
                .createdUtc(Instant.now())
                .ingestedAt(Instant.now())
                .build();
        postRepository.upsertAll(List.of(updated));
        assertEquals(16L, postRepository.count());

        ResponseEntity<Map<String, Long>> reindexRes = restTemplate.exchange(
                "/api/admin/reindex",
                HttpMethod.POST, null, new ParameterizedTypeReference<>() {});
        assertEquals(HttpStatus.OK, reindexRes.getStatusCode());
        assertEquals(16L, reindexRes.getBody().get("reindexedCount"));

        ResponseEntity<SearchResponse> afterReindex = restTemplate.getForEntity(
                "/api/search?q=OpenTelemetry", SearchResponse.class);
        assertEquals(99, afterReindex.getBody().getResults().get(0).getScore());
    }
}
