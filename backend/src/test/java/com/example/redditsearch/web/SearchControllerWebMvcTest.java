package com.example.redditsearch.web;

import com.example.redditsearch.config.AppProperties;
import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.config.WebConfig;
import com.example.redditsearch.indexing.ElasticsearchIndexer;
import com.example.redditsearch.ingestion.IngestionResult;
import com.example.redditsearch.ingestion.IngestionService;
import com.example.redditsearch.ingestion.RedditApiException;
import com.example.redditsearch.ingestion.SeedDataService;
import com.example.redditsearch.model.RedditPost;
import com.example.redditsearch.repository.RedditPostRepository;
import com.example.redditsearch.search.AutocompleteController;
import com.example.redditsearch.search.SearchController;
import com.example.redditsearch.search.SearchResponse;
import com.example.redditsearch.search.SearchService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {SearchController.class, AutocompleteController.class})
@Import({WebConfig.class, AppProperties.class, RedditApiConfig.class, GlobalExceptionHandler.class})
@TestPropertySource(properties = {
        "app.admin.api-key=test-admin-secret",
        "reddit.api.tracked-subreddits=programming,java"
})
class SearchControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private SearchService searchService;
    @MockBean
    private RedditPostRepository postRepository;
    @MockBean
    private ElasticsearchIndexer elasticsearchIndexer;
    @MockBean
    private IngestionService ingestionService;
    @MockBean
    private SeedDataService seedDataService;

    @Test
    void searchSupportsMultiSubredditParamsAndReturnsPagedPayload() throws Exception {
        SearchResponse payload = SearchResponse.builder()
                .query("raft")
                .totalHits(1)
                .page(0)
                .size(10)
                .totalPages(1)
                .results(List.of())
                .build();
        when(searchService.search(eq("raft"), eq(List.of("programming", "java")), eq("relevance"), eq(0), eq(10)))
                .thenReturn(payload);

        mockMvc.perform(get("/api/search")
                        .param("q", "raft")
                        .param("subreddit", "programming")
                        .param("subreddit", "java"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalHits").value(1))
                .andExpect(jsonPath("$.totalPages").value(1));
    }

    @Test
    void mapsIllegalArgumentExceptionToStructured400Error() throws Exception {
        when(searchService.search(eq(""), org.mockito.ArgumentMatchers.<List<String>>isNull(), eq("relevance"), eq(0), eq(500)))
                .thenThrow(new IllegalArgumentException("size must be between 1 and 100"));

        mockMvc.perform(get("/api/search").param("size", "500"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("size must be between 1 and 100"));
    }

    @Test
    void postDetailReturns200Or404() throws Exception {
        when(postRepository.findById("t3_found"))
                .thenReturn(Optional.of(RedditPost.builder().id("t3_found").title("Found").build()));
        when(postRepository.findById("t3_missing")).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/posts/t3_found"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Found"));

        mockMvc.perform(get("/api/posts/t3_missing"))
                .andExpect(status().isNotFound());
    }

    @Test
    void adminEndpointsEnforceAdminKeyAndMapRedditApiExceptionTo502() throws Exception {
        // Missing key -> 401
        mockMvc.perform(post("/api/admin/seed"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        // Valid key -> 200
        when(seedDataService.loadSampleData())
                .thenReturn(new IngestionResult("*", "seed", 16, 16, 12));
        mockMvc.perform(post("/api/admin/seed").header("X-Admin-Key", "test-admin-secret"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.indexedCount").value(16));

        // Upstream Reddit failure -> 502 Bad Gateway
        when(ingestionService.ingestNew("programming", 25))
                .thenThrow(new RedditApiException("Reddit API credentials are not configured"));
        mockMvc.perform(post("/api/admin/ingest/programming").header("X-Admin-Key", "test-admin-secret"))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.status").value(502));
    }

    @Test
    void autocompleteEndpointsReturnSuggestions() throws Exception {
        when(searchService.autocomplete("dist")).thenReturn(List.of("Distributed consensus"));
        when(searchService.autocompleteQueries("dist")).thenReturn(List.of("distributed systems"));

        mockMvc.perform(get("/api/autocomplete").param("prefix", "dist"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0]").value("Distributed consensus"));

        mockMvc.perform(get("/api/autocomplete/queries").param("prefix", "dist"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0]").value("distributed systems"));
    }
}
