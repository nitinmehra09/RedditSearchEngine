package com.example.redditsearch.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.elasticsearch.repository.config.EnableElasticsearchRepositories;

@Configuration
@EnableElasticsearchRepositories(basePackages = "com.example.redditsearch.repository")
public class ElasticsearchConfig {
    // Custom configurations can go here if needed.
    // Spring Boot autoconfigures Client based on application.yml properties.
}
