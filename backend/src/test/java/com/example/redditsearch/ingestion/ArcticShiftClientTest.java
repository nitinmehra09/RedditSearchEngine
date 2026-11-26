package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.ArcticShiftProperties;
import com.example.redditsearch.config.RedditApiConfig;
import com.example.redditsearch.model.RedditPost;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class ArcticShiftClientTest {

    @Test
    void fetchesLivePostsAndRetriesTransient422() {
        ArcticShiftProperties props = new ArcticShiftProperties();
        props.setBaseUrl("https://arctic-shift.photon-reddit.com");
        props.setMaxRetries(2);

        RedditApiConfig redditConfig = new RedditApiConfig();
        redditConfig.setUserAgent("RedditSearchEngine/0.1");

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        String payload = """
                {"data":[
                  {
                    "id":"1y52jgb",
                    "name":"t3_1y52jgb",
                    "subreddit":"programming",
                    "title":"Open source projects with fast PR reviews",
                    "selftext":"Counted PR response times across repos.",
                    "author":"swithek",
                    "url":"https://example.org/post",
                    "permalink":"/r/programming/comments/1y52jgb/open_source/",
                    "score":18,
                    "num_comments":4,
                    "created_utc":1795596633
                  }
                ]}
                """;

        server.expect(requestTo("https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=programming&limit=5&sort=desc"))
                .andRespond(withStatus(HttpStatus.UNPROCESSABLE_ENTITY));
        server.expect(requestTo("https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=programming&limit=5&sort=desc"))
                .andRespond(withSuccess(payload, MediaType.APPLICATION_JSON));

        List<Long> sleeps = new ArrayList<>();
        ArcticShiftClient client = new ArcticShiftClient(props, redditConfig, builder, sleeps::add);

        List<RedditPost> posts = client.fetchNewPosts("programming", 5);
        assertEquals(1, posts.size());
        assertEquals("t3_1y52jgb", posts.get(0).getId());
        assertEquals("https://www.reddit.com/r/programming/comments/1y52jgb/open_source/", posts.get(0).getPermalink());
        assertEquals(List.of(1000L), sleeps);
        server.verify();
    }
}
