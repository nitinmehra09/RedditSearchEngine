package com.example.redditsearch.ingestion;

import com.example.redditsearch.config.RedditApiConfig;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class RedditAuthServiceTest {

    private static RedditApiConfig configuredProps() {
        RedditApiConfig cfg = new RedditApiConfig();
        cfg.setClientId("cid");
        cfg.setClientSecret("csecret");
        cfg.setUsername("dev_user");
        cfg.setPassword("dev_pass");
        cfg.setUserAgent("RedditSearchEngine/0.1 by dev_user");
        cfg.setAuthUrl("https://www.reddit.com/api/v1/access_token");
        cfg.setBaseUrl("https://oauth.reddit.com");
        return cfg;
    }

    @Test
    void throwsWhenCredentialsAreMissing() {
        RedditApiConfig unconfigured = new RedditApiConfig();
        unconfigured.setUserAgent("Test/0.1");
        RedditAuthService service = new RedditAuthService(unconfigured, RestClient.builder());

        RedditApiException ex = assertThrows(RedditApiException.class, service::getAccessToken);
        assertTrue(ex.getMessage().contains("not configured"));
    }

    @Test
    void cachesTokenAndRefreshesAfterInvalidation() {
        RedditApiConfig cfg = configuredProps();
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(requestTo("https://www.reddit.com/api/v1/access_token"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"access_token\":\"tok-1\",\"expires_in\":3600}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://www.reddit.com/api/v1/access_token"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"access_token\":\"tok-2\",\"expires_in\":3600}", MediaType.APPLICATION_JSON));

        Clock fixedClock = Clock.fixed(Instant.parse("2026-07-01T00:00:00Z"), ZoneOffset.UTC);
        RedditAuthService service = new RedditAuthService(cfg, builder, fixedClock);

        assertEquals("tok-1", service.getAccessToken());
        // Second call hits cache without extra HTTP call
        assertEquals("tok-1", service.getAccessToken());

        service.invalidateToken();
        assertEquals("tok-2", service.getAccessToken());

        server.verify();
    }

    @Test
    void surfacesInvalidGrantErrorFromTokenEndpoint() {
        RedditApiConfig cfg = configuredProps();
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(requestTo("https://www.reddit.com/api/v1/access_token"))
                .andRespond(withSuccess("{\"error\":\"invalid_grant\"}", MediaType.APPLICATION_JSON));

        RedditAuthService service = new RedditAuthService(cfg, builder);
        RedditApiException ex = assertThrows(RedditApiException.class, service::getAccessToken);
        assertTrue(ex.getMessage().contains("invalid_grant"));
    }
}
