package com.example.redditsearch.search;

import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.indexing.ElasticsearchIndexer;
import com.example.redditsearch.ingestion.IngestionResult;
import com.example.redditsearch.ingestion.IngestionService;
import com.example.redditsearch.ingestion.SeedDataService;
import com.example.redditsearch.model.RedditPost;
import com.example.redditsearch.repository.RedditPostRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Slf4j
public class SearchController {

    private final SearchService searchService;
    private final RedditPostRepository postRepository;
    private final ElasticsearchIndexer elasticsearchIndexer;
    private final IngestionService ingestionService;
    private final SeedDataService seedDataService;
    private final RedditApiConfig redditApiConfig;

    @GetMapping("/search")
    public ResponseEntity<SearchResponse> search(
            @RequestParam(value = "q", required = false, defaultValue = "") String query,
            @RequestParam(value = "subreddit", required = false) List<String> subreddits,
            @RequestParam(value = "sortBy", required = false, defaultValue = "relevance") String sortBy,
            @RequestParam(value = "page", required = false, defaultValue = "0") int page,
            @RequestParam(value = "size", required = false, defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(searchService.search(query, subreddits, sortBy, page, size));
    }

    @GetMapping("/posts/{id}")
    public ResponseEntity<RedditPost> getPostDetail(@PathVariable("id") String id) {
        return postRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/subreddits")
    public ResponseEntity<List<String>> getTrackedSubreddits() {
        return ResponseEntity.ok(redditApiConfig.getNormalizedSubreddits());
    }

    @GetMapping("/status")
    public ResponseEntity<StatusResponse> getStatus() {
        long pgCount = safePostgresCount();
        long esCount = elasticsearchIndexer.count();
        return ResponseEntity.ok(new StatusResponse(
                redditApiConfig.isConfigured(),
                ingestionService.activeSourceName(),
                pgCount,
                esCount,
                redditApiConfig.getNormalizedSubreddits()
        ));
    }

    @PostMapping("/admin/ingest/{subreddit}")
    public ResponseEntity<IngestionResult> triggerManualIngestion(
            @PathVariable("subreddit") String subreddit,
            @RequestParam(value = "limit", required = false, defaultValue = "25") int limit
    ) {
        log.info("Manual ingestion triggered for r/{} (limit={})", subreddit, limit);
        return ResponseEntity.ok(ingestionService.ingestNew(subreddit, limit));
    }

    @PostMapping("/admin/backfill/{subreddit}")
    public ResponseEntity<IngestionResult> triggerBackfill(
            @PathVariable("subreddit") String subreddit,
            @RequestParam(value = "t", required = false, defaultValue = "day") String timeFilter,
            @RequestParam(value = "limit", required = false, defaultValue = "50") int limit
    ) {
        log.info("Manual backfill triggered for r/{}/top?t={} (limit={})", subreddit, timeFilter, limit);
        return ResponseEntity.ok(ingestionService.backfillTop(subreddit, timeFilter, limit));
    }

    @PostMapping("/admin/seed")
    public ResponseEntity<IngestionResult> seedSampleData() {
        log.info("Manual sample data seed triggered");
        return ResponseEntity.ok(seedDataService.loadSampleData());
    }

    @PostMapping("/admin/reindex")
    public ResponseEntity<Map<String, Long>> reindex() {
        log.info("Manual Elasticsearch reindex triggered");
        long count = elasticsearchIndexer.reindexAllFromPostgres();
        return ResponseEntity.ok(Map.of("reindexedCount", count));
    }

    private long safePostgresCount() {
        try {
            return postRepository.count();
        } catch (Exception e) {
            log.debug("Could not read Postgres count: {}", e.getMessage());
            return 0L;
        }
    }
}
