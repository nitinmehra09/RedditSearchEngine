package com.example.redditsearch.indexing;

import com.example.redditsearch.model.RedditPost;
import com.example.redditsearch.model.RedditPostDocument;
import com.example.redditsearch.repository.RedditPostSearchRepository;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.IndexOperations;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class ElasticsearchIndexer {

    private final RedditPostSearchRepository searchRepository;
    private final PostDocumentMapper mapper;
    private final ElasticsearchOperations elasticsearchOperations;

    @PostConstruct
    public void initIndex() {
        try {
            IndexOperations indexOps = elasticsearchOperations.indexOps(RedditPostDocument.class);
            if (!indexOps.exists()) {
                log.info("Elasticsearch index 'reddit_posts' does not exist. Creating with mapping...");
                indexOps.createWithMapping();
                log.info("Elasticsearch index 'reddit_posts' created successfully.");
            } else {
                log.info("Elasticsearch index 'reddit_posts' already exists.");
            }
        } catch (Exception e) {
            log.error("Failed to check or create Elasticsearch index 'reddit_posts' on startup", e);
            // Don't crash the application, but log it clearly
        }
    }

    /**
     * Indexes a list of RedditPost entities into Elasticsearch.
     *
     * @param posts The list of posts to index
     */
    public void indexPosts(List<RedditPost> posts) {
        if (posts == null || posts.isEmpty()) {
            return;
        }

        try {
            List<RedditPostDocument> documents = posts.stream()
                    .map(mapper::mapToDocument)
                    .collect(Collectors.toList());

            searchRepository.saveAll(documents);
            log.info("Successfully indexed {} documents into Elasticsearch.", documents.size());
        } catch (Exception e) {
            log.error("Failed to bulk-index documents into Elasticsearch", e);
            throw new RuntimeException("Elasticsearch indexing failed: " + e.getMessage(), e);
        }
    }

    /**
     * Indexes a single RedditPost entity into Elasticsearch.
     *
     * @param post The post to index
     */
    public void indexPost(RedditPost post) {
        if (post == null) {
            return;
        }

        try {
            RedditPostDocument doc = mapper.mapToDocument(post);
            searchRepository.save(doc);
            log.debug("Successfully indexed document ID {} into Elasticsearch.", post.getId());
        } catch (Exception e) {
            log.error("Failed to index document ID {} into Elasticsearch", post.getId(), e);
            throw new RuntimeException("Elasticsearch indexing failed for ID " + post.getId() + ": " + e.getMessage(), e);
        }
    }
}


