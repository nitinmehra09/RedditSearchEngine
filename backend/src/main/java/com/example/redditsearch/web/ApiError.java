package com.example.redditsearch.web;

import java.time.Instant;

/**
 * Uniform JSON error body returned by {@link GlobalExceptionHandler}.
 */
public record ApiError(Instant timestamp, int status, String error, String message, String path) {
}
