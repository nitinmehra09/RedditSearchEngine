package com.example.redditsearch.repository;

import com.example.redditsearch.model.RedditPostDocument;
import org.springframework.data.elasticsearch.repository.ElasticsearchRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RedditPostSearchRepository extends ElasticsearchRepository<RedditPostDocument, String> {
}
