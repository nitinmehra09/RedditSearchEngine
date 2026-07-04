package com.example.redditsearch.search;

import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.ingestion.IngestionScheduler;
import com.example.redditsearch.model.RedditPost;
import com.example.redditsearch.repository.RedditPostRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@CrossOrigin(origins = "*") // Allow React frontend to consume endpoints
@Slf4j
public class SearchController {

    private final SearchService searchService;
    private final RedditPostRepository postRepository;
    private final IngestionScheduler ingestionScheduler;
    private final RedditApiConfig redditApiConfig;

    @GetMapping("/search")
    public ResponseEntity<SearchResponse> search(
            @RequestParam(value = "q", required = false, defaultValue = "") String query,
            @RequestParam(value = "subreddit", required = false) String subreddit,
            @RequestParam(value = "sortBy", required = false, defaultValue = "relevance") String sortBy,
            @RequestParam(value = "page", required = false, defaultValue = "0") int page,
            @RequestParam(value = "size", required = false, defaultValue = "10") int size
    ) {
        try {
            SearchResponse response = searchService.search(query, subreddit, sortBy, page, size);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            log.error("Search query failed", e);
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/posts/{id}")
    public ResponseEntity<RedditPost> getPostDetail(@PathVariable("id") String id) {
        return postRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/subreddits")
    public ResponseEntity<List<String>> getTrackedSubreddits() {
        return ResponseEntity.ok(redditApiConfig.getTrackedSubreddits());
    }

    @PostMapping("/admin/ingest/{subreddit}")
    public ResponseEntity<List<RedditPost>> triggerManualIngestion(
            @PathVariable("subreddit") String subreddit,
            @RequestParam(value = "limit", required = false, defaultValue = "25") int limit
    ) {
        log.info("Manual ingestion triggered for subreddit r/{} with limit {}", subreddit, limit);
        try {
            List<RedditPost> posts = ingestionScheduler.ingestSubreddit(subreddit, limit);
            return ResponseEntity.ok(posts);
        } catch (Exception e) {
            log.error("Manual ingestion failed for r/{}", subreddit, e);
            return ResponseEntity.internalServerError().build();
        }
    }
}

