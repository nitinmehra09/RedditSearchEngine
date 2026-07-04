package com.example.redditsearch.ingestion;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import java.util.List;

public class RedditApiDtos {

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class RedditListingResponse {
        private String kind;
        private ListingData data;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ListingData {
        private List<ChildNode> children;
        private String after;
        private String before;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class ChildNode {
        private String kind;
        private PostData data;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class PostData {
        private String id;
        private String name; // This is the unique fullname (e.g., t3_abc123)
        private String title;
        private String selftext;
        private String author;
        private String url;
        private String permalink;
        private Integer score;

        @JsonProperty("num_comments")
        private Integer numComments;

        @JsonProperty("created_utc")
        private Double createdUtc; // Reddit API returns created_utc as a Double epoch second
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class TokenResponse {
        @JsonProperty("access_token")
        private String accessToken;

        @JsonProperty("token_type")
        private String tokenType;

        @JsonProperty("expires_in")
        private Long expiresIn;

        private String scope;
    }
}
