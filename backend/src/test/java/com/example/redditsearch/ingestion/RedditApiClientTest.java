package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.ingestion.RedditApiDtos.PostData;
import com.example.redditsearch.model.RedditPost;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withUnauthorizedRequest;

class RedditApiClientTest {

    private static RedditApiConfig defaultConfig() {
        RedditApiConfig cfg = new RedditApiConfig();
        cfg.setBaseUrl("https://oauth.reddit.com");
        cfg.setUserAgent("TestAgent/0.1");
        cfg.setMaxRetries(2);
        return cfg;
    }

    @Test
    void convertToEntityMapsFieldsAndExpandsRelativePermalink() {
        RedditAuthService authService = Mockito.mock(RedditAuthService.class);
        RedditApiClient client = new RedditApiClient(defaultConfig(), authService, RestClient.builder(), ms -> {});

        PostData data = new PostData();
        data.setId("abc123");
        data.setName("t3_abc123");
        data.setTitle("Test Title");
        data.setSelftext("Test Body");
        data.setAuthor("author1");
        data.setUrl("https://example.com");
        data.setPermalink("/r/programming/comments/abc123/test");
        data.setScore(42);
        data.setNumComments(10);
        data.setCreatedUtc(1680000000.0);

        RedditPost post = client.convertToEntity(data, "Programming");

        assertNotNull(post);
        assertEquals("t3_abc123", post.getId());
        assertEquals("programming", post.getSubreddit());
        assertEquals("Test Title", post.getTitle());
        assertEquals("Test Body", post.getSelftext());
        assertEquals("author1", post.getAuthor());
        assertEquals("https://example.com", post.getUrl());
        assertEquals("https://www.reddit.com/r/programming/comments/abc123/test", post.getPermalink());
        assertEquals(42, post.getScore());
        assertEquals(10, post.getNumComments());
        assertEquals(Instant.ofEpochMilli(1680000000000L), post.getCreatedUtc());
        assertNotNull(post.getIngestedAt());
    }

    @Test
    void followsAfterCursorAcrossPages() {
        RedditAuthService authService = Mockito.mock(RedditAuthService.class);
        when(authService.getAccessToken()).thenReturn("token-xyz");

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        String page1 = """
                {"kind":"Listing","data":{"after":"t3_p1","children":[
                  {"kind":"t3","data":{"name":"t3_p1","title":"First","score":5,"num_comments":1,"created_utc":1700000000}}
                ]}}
                """;
        String page2 = """
                {"kind":"Listing","data":{"after":null,"children":[
                  {"kind":"t3","data":{"name":"t3_p2","title":"Second","score":0,"num_comments":0,"created_utc":1700000100}}
                ]}}
                """;

        server.expect(requestTo("https://oauth.reddit.com/r/java/new?limit=2&raw_json=1"))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer token-xyz"))
                .andRespond(withSuccess(page1, MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://oauth.reddit.com/r/java/new?limit=1&raw_json=1&after=t3_p1"))
                .andRespond(withSuccess(page2, MediaType.APPLICATION_JSON));

        RedditApiClient client = new RedditApiClient(defaultConfig(), authService, builder, ms -> {});
        List<RedditPost> posts = client.fetchNewPosts("java", 2);

        assertEquals(2, posts.size());
        assertEquals("t3_p1", posts.get(0).getId());
        assertEquals("t3_p2", posts.get(1).getId());
        server.verify();
    }

    @Test
    void retriesOn429HonoringRetryAfterAndRefreshesTokenOn401() {
        RedditAuthService authService = Mockito.mock(RedditAuthService.class);
        when(authService.getAccessToken()).thenReturn("stale-token", "fresh-token", "fresh-token");

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        HttpHeaders rateHeaders = new HttpHeaders();
        rateHeaders.set(HttpHeaders.RETRY_AFTER, "3");

        server.expect(requestTo("https://oauth.reddit.com/r/springboot/new?limit=5&raw_json=1"))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer stale-token"))
                .andRespond(withUnauthorizedRequest());
        server.expect(requestTo("https://oauth.reddit.com/r/springboot/new?limit=5&raw_json=1"))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer fresh-token"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).headers(rateHeaders));
        server.expect(requestTo("https://oauth.reddit.com/r/springboot/new?limit=5&raw_json=1"))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer fresh-token"))
                .andRespond(withSuccess("{\"data\":{\"children\":[]}}", MediaType.APPLICATION_JSON));

        List<Long> sleeps = new ArrayList<>();
        RedditApiClient client = new RedditApiClient(defaultConfig(), authService, builder, sleeps::add);

        List<RedditPost> posts = client.fetchNewPosts("springboot", 5);
        assertEquals(0, posts.size());
        assertEquals(List.of(3000L), sleeps);
        verify(authService).invalidateToken();
        server.verify();
    }

    @Test
    void rejectsInvalidSubredditNamesAndTimeFilters() {
        RedditAuthService authService = Mockito.mock(RedditAuthService.class);
        RedditApiClient client = new RedditApiClient(defaultConfig(), authService, RestClient.builder(), ms -> {});

        assertThrows(IllegalArgumentException.class, () -> client.fetchNewPosts("../secret", 5));
        assertThrows(IllegalArgumentException.class, () -> client.fetchTopPosts("java", "decade", 5));
    }
}
