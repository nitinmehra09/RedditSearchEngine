package com.example.redditsearch.search;

import co.elastic.clients.elasticsearch._types.SortOrder;
import co.elastic.clients.elasticsearch._types.query_dsl.*;
import co.elastic.clients.json.JsonData;
import com.example.redditsearch.model.RedditPostDocument;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.elasticsearch.client.elc.NativeQuery;
import org.springframework.data.elasticsearch.client.elc.NativeQueryBuilder;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.SearchHit;
import org.springframework.data.elasticsearch.core.SearchHits;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class SearchService {

    private final ElasticsearchOperations elasticsearchOperations;

    /**
     * Executes a full-text search with relevance ranking (BM25 boosted by score/upvotes and recency)
     *
     * @param queryText The search term (can be empty to match all)
     * @param subreddit Optional filter by subreddit
     * @param sortBy    Optional sorting: relevance, top, newest
     * @param page      Page index (0-based)
     * @param size      Page size
     * @return SearchResponse DTO
     */
    public SearchResponse search(String queryText, String subreddit, String sortBy, int page, int size) {
        log.info("Searching for query: '{}', subreddit: '{}', sortBy: '{}', page: {}, size: {}",
                queryText, subreddit, sortBy, page, size);

        NativeQueryBuilder queryBuilder = NativeQuery.builder();

        // 1. Build the base query
        Query baseQuery;
        if (queryText == null || queryText.trim().isEmpty()) {
            baseQuery = Query.of(q -> q.matchAll(m -> m));
        } else {
            baseQuery = Query.of(q -> q.multiMatch(mm -> mm
                    .query(queryText)
                    .fields("title^3", "selftext") // Boost title matches over post body
                    .analyzer("english")
            ));
        }

        // 2. Wrap base query with function_score to apply upvotes boost and recency decay
        Query functionScoreQuery = Query.of(q -> q.functionScore(fs -> fs
                .query(baseQuery)
                // Score = BM25 * log1p(score) * gauss(createdUtc)
                .scoreMode(FunctionScoreMode.Multiply)
                .boostMode(FunctionBoostMode.Multiply)
                .functions(
                        // Function 1: Field Value Factor on 'score' (Reddit upvotes)
                        FunctionScore.of(f -> f.fieldValueFactor(fv -> fv
                                .field("score")
                                .modifier(FieldValueFactorModifier.Log1p)
                                .factor(1.0)
                                .missing(0.0)
                        )),
                        // Function 2: Gauss decay on 'createdUtc' (Recency boost)
                        FunctionScore.of(f -> f.gauss(g -> g
                                .field("createdUtc")
                                .placement(p -> p
                                        .origin(JsonData.of(Instant.now().toString()))
                                        .scale(JsonData.of("7d"))   // decay rate of 0.5 over 7 days
                                        .offset(JsonData.of("1d"))  // 1 day offset (no decay first 24h)
                                        .decay(0.5)
                                )
                        ))
                )
        ));

        // 3. Build the Bool Query if we have filters (like subreddit)
        if (subreddit != null && !subreddit.trim().isEmpty()) {
            queryBuilder.withQuery(q -> q.bool(b -> b
                    .must(functionScoreQuery)
                    .filter(f -> f.term(t -> t
                            .field("subreddit")
                            .value(subreddit.trim().toLowerCase())
                    ))
            ));
        } else {
            queryBuilder.withQuery(functionScoreQuery);
        }

        // 4. Apply sorting
        if ("top".equalsIgnoreCase(sortBy)) {
            queryBuilder.withSort(s -> s.field(f -> f.field("score").order(SortOrder.Desc)));
        } else if ("newest".equalsIgnoreCase(sortBy)) {
            queryBuilder.withSort(s -> s.field(f -> f.field("createdUtc").order(SortOrder.Desc)));
        }
        // Default is sorted by elasticsearch _score (which combines BM25 and our functions)

        // 5. Apply pagination
        Pageable pageable = PageRequest.of(page, size);
        queryBuilder.withPageable(pageable);

        // 6. Execute search
        SearchHits<RedditPostDocument> searchHits = elasticsearchOperations.search(
                queryBuilder.build(),
                RedditPostDocument.class
        );

        // 7. Map results to response DTO
        List<RedditPostDocument> results = searchHits.stream()
                .map(SearchHit::getContent)
                .collect(Collectors.toList());

        long totalHits = searchHits.getTotalHits();

        return SearchResponse.builder()
                .query(queryText)
                .totalHits(totalHits)
                .results(results)
                .build();
    }

    /**
     * Executes autocomplete prefix query on the search_as_you_type subfield of title
     *
     * @param prefix Prefix keyword typed by the user
     * @return List of suggested titles
     */
    public List<String> autocomplete(String prefix) {
        if (prefix == null || prefix.trim().isEmpty()) {
            return new ArrayList<>();
        }

        log.debug("Autocomplete query for prefix: '{}'", prefix);

        // Query the multi-field title.suggest with bool_prefix match type
        NativeQuery query = NativeQuery.builder()
                .withQuery(q -> q.multiMatch(mm -> mm
                        .query(prefix.trim())
                        .type(TextQueryType.BoolPrefix)
                        .fields("title.suggest", "title.suggest._2gram", "title.suggest._3gram")
                ))
                .withPageable(PageRequest.of(0, 15)) // Fetch enough hits to find unique titles
                .build();

        SearchHits<RedditPostDocument> searchHits = elasticsearchOperations.search(query, RedditPostDocument.class);

        return searchHits.stream()
                .map(SearchHit::getContent)
                .map(RedditPostDocument::getTitle)
                .filter(title -> title != null && !title.isEmpty())
                .distinct()
                .limit(10) // Limit to top 10 unique suggestions
                .collect(Collectors.toList());
    }
}

