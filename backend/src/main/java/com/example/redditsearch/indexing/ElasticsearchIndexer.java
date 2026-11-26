package com.example.redditsearch.indexing;

import com.example.redditsearch.model.RedditPost;
import com.example.redditsearch.model.RedditPostDocument;
import com.example.redditsearch.repository.RedditPostRepository;
import com.example.redditsearch.repository.RedditPostSearchRepository;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.IndexOperations;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Manages the {@code reddit_posts} Elasticsearch index and synchronizes {@link RedditPost} entities into it.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ElasticsearchIndexer {

    private static final int REINDEX_BATCH_SIZE = 200;

    private final RedditPostSearchRepository searchRepository;
    private final RedditPostRepository postRepository;
    private final PostDocumentMapper mapper;
    private final ElasticsearchOperations elasticsearchOperations;

    @PostConstruct
    public void initIndex() {
        ensureIndexExists();
    }

    public void ensureIndexExists() {
        try {
            IndexOperations indexOps = elasticsearchOperations.indexOps(RedditPostDocument.class);
            if (!indexOps.exists()) {
                log.info("Elasticsearch index 'reddit_posts' does not exist. Creating with mapping...");
                indexOps.createWithMapping();
                log.info("Elasticsearch index 'reddit_posts' created successfully.");
            }
        } catch (Exception e) {
            log.warn("Could not verify/create Elasticsearch index 'reddit_posts' at startup: {}", e.getMessage());
        }
    }

    /**
     * Bulk-indexes a list of {@link RedditPost} entities into Elasticsearch.
     */
    public void indexPosts(List<RedditPost> posts) {
        if (posts == null || posts.isEmpty()) {
            return;
        }
        ensureIndexExists();
        List<RedditPostDocument> documents = posts.stream()
                .map(mapper::mapToDocument)
                .toList();
        searchRepository.saveAll(documents);
        elasticsearchOperations.indexOps(RedditPostDocument.class).refresh();
        log.info("Indexed {} documents into Elasticsearch.", documents.size());
    }

    public void indexPost(RedditPost post) {
        if (post == null) {
            return;
        }
        indexPosts(List.of(post));
    }

    /**
     * Rebuilds the Elasticsearch index from scratch using PostgreSQL (system of record).
     *
     * @return total number of documents re-indexed
     */
    public long reindexAllFromPostgres() {
        IndexOperations indexOps = elasticsearchOperations.indexOps(RedditPostDocument.class);
        if (indexOps.exists()) {
            indexOps.delete();
        }
        indexOps.createWithMapping();

        long total = 0;
        int pageNum = 0;
        Page<RedditPost> page;
        do {
            page = postRepository.findAll(PageRequest.of(pageNum++, REINDEX_BATCH_SIZE));
            if (page.hasContent()) {
                List<RedditPostDocument> docs = page.getContent().stream()
                        .map(mapper::mapToDocument)
                        .toList();
                searchRepository.saveAll(docs);
                total += docs.size();
            }
        } while (page.hasNext());

        indexOps.refresh();
        log.info("Re-indexed {} documents from PostgreSQL into Elasticsearch.", total);
        return total;
    }

    public long count() {
        try {
            IndexOperations indexOps = elasticsearchOperations.indexOps(RedditPostDocument.class);
            if (!indexOps.exists()) {
                return 0L;
            }
            return searchRepository.count();
        } catch (Exception e) {
            log.debug("Could not read Elasticsearch document count: {}", e.getMessage());
            return 0L;
        }
    }
}
