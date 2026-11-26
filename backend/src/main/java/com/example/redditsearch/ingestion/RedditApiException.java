package com.example.redditsearch.ingestion;

/**
 * Raised when the Reddit API cannot be reached, rejects our credentials, or keeps failing after retries.
 * Mapped to HTTP 502 by the global exception handler.
 */
public class RedditApiException extends RuntimeException {
    public RedditApiException(String message) {
        super(message);
    }

    public RedditApiException(String message, Throwable cause) {
        super(message, cause);
    }
}
