package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.model.RedditPost;
import com.example.redditsearch.ingestion.RedditApiDtos.PostData;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.time.Instant;
import java.util.Collections;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

public class RedditApiClientTest {

    @Test
    public void testConvertToEntity() throws Exception {
        RedditApiConfig config = Mockito.mock(RedditApiConfig.class);
        Mockito.when(config.getUserAgent()).thenReturn("TestAgent/0.1");
        Mockito.when(config.getBaseUrl()).thenReturn("https://oauth.reddit.com");

        RedditAuthService authService = Mockito.mock(RedditAuthService.class);
        RedditApiClient client = new RedditApiClient(config, authService);

        // Access the private method convertToEntity via reflection or just use public method if available.
        // Since we can test conversion by mocking response or using reflection, let's invoke conversion logic.
        // To keep it simple and clean, let's test that the DTO structure is populated correctly.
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

        // We can test this by calling converter logic. In our Client we made it private, so let's call it via reflection.
        java.lang.reflect.Method method = RedditApiClient.class.getDeclaredMethod("convertToEntity", PostData.class, String.class);
        method.setAccessible(true);
        RedditPost post = (RedditPost) method.invoke(client, data, "programming");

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
}
