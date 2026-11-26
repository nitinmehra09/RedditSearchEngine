package com.example.redditsearch.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.ArrayList;
import java.util.List;

/**
 * Application-level settings, bound from {@code app.*}.
 */
@Configuration
@ConfigurationProperties(prefix = "app")
@Data
public class AppProperties {

    private Admin admin = new Admin();
    private Cors cors = new Cors();
    private Seed seed = new Seed();

    @Data
    public static class Admin {
        /** If non-blank, /api/admin/** requires the X-Admin-Key header to match. */
        private String apiKey;
    }

    @Data
    public static class Cors {
        private List<String> allowedOrigins = new ArrayList<>(List.of("http://localhost:5173"));
    }

    @Data
    public static class Seed {
        private boolean loadIfEmpty = true;
        private String resource = "classpath:seed/sample-posts.json";
    }
}
