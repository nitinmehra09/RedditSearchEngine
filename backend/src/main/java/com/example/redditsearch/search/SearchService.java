package com.example.redditsearch.search;

import co.elastic.clients.elasticsearch._types.FieldValue;
import co.elastic.clients.elasticsearch._types.SortOrder;
import co.elastic.clients.elasticsearch._types.query_dsl.FieldValueFactorModifier;
import co.elastic.clients.elasticsearch._types.query_dsl.FunctionBoostMode;
import co.elastic.clients.elasticsearch._types.query_dsl.FunctionScore;
import co.elastic.clients.elasticsearch._types.query_dsl.FunctionScoreMode;
import co.elastic.clients.elasticsearch._types.query_dsl.Query;
import co.elastic.clients.elasticsearch._types.query_dsl.TextQueryType;
import co.elastic.clients.json.JsonData;
import com.example.redditsearch.model.RedditPostDocument;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.elasticsearch.client.elc.NativeQuery;
import org.springframework.data.elasticsearch.client.elc.NativeQueryBuilder;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.SearchHit;
import org.springframework.data.elasticsearch.core.SearchHits;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class SearchService {

    public static final int MAX_PAGE_SIZE = 100;
    private static final Set<String> ALLOWED_SORTS = Set.of("relevance", "top", "newest");

    private final ElasticsearchOperations elasticsearchOperations;
    private final QueryTrie queryTrie;

    /**
     * Convenience overload for single-subreddit callers.
     */
    public SearchResponse search(String queryText, String subreddit, String sortBy, int page, int size) {
        List<String> subs = StringUtils.hasText(subreddit) ? List.of(subreddit) : List.of();
        return search(queryText, subs, sortBy, page, size);
    }

    /**
     * Executes full-text search with BM25 relevance boosted by Reddit upvotes ({@code log2p(score)})
     * and Gaussian recency decay on {@code createdUtc}.
     * <p>
     * Why {@code log2p} instead of {@code log1p}? {@code log1p(0) = log10(1) = 0}, which under
     * {@code Multiply} boost mode zeroes out the BM25 score of brand-new posts with 0 upvotes.
     * {@code log2p(score) = log10(2 + score)} yields {@code ~0.301} at 0 upvotes while smoothly
     * rewarding popular posts.
     */
    public SearchResponse search(String queryText, List<String> subreddits, String sortBy, int page, int size) {
        if (page < 0) {
            throw new IllegalArgumentException("page must be >= 0");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new IllegalArgumentException("size must be between 1 and " + MAX_PAGE_SIZE);
        }
        String normalizedSort = StringUtils.hasText(sortBy) ? sortBy.trim().toLowerCase(Locale.ROOT) : "relevance";
        if (!ALLOWED_SORTS.contains(normalizedSort)) {
            throw new IllegalArgumentException("Invalid sortBy '" + sortBy + "'. Allowed: " + ALLOWED_SORTS);
        }

        String trimmedQuery = queryText == null ? "" : queryText.trim();
        List<String> normalizedSubs = normalizeSubreddits(subreddits);

        log.debug("Searching query='{}', subreddits={}, sortBy='{}', page={}, size={}",
                trimmedQuery, normalizedSubs, normalizedSort, page, size);

        if (!trimmedQuery.isEmpty() && page == 0) {
            queryTrie.record(trimmedQuery);
        }

        NativeQuery searchQuery = buildSearchQuery(trimmedQuery, normalizedSubs, normalizedSort, page, size);
        SearchHits<RedditPostDocument> searchHits = elasticsearchOperations.search(
                searchQuery, RedditPostDocument.class);

        List<RedditPostDocument> results = searchHits.stream()
                .map(SearchHit::getContent)
                .toList();

        long totalHits = searchHits.getTotalHits();
        int totalPages = totalHits == 0 ? 0 : (int) Math.ceil((double) totalHits / size);

        return SearchResponse.builder()
                .query(trimmedQuery)
                .totalHits(totalHits)
                .page(page)
                .size(size)
                .totalPages(totalPages)
                .results(results)
                .build();
    }

    /**
     * Package-visible so unit tests can inspect the constructed Elasticsearch query DSL directly.
     */
    NativeQuery buildSearchQuery(String trimmedQuery, List<String> normalizedSubs,
                                 String normalizedSort, int page, int size) {
        NativeQueryBuilder queryBuilder = NativeQuery.builder();

        Query baseQuery = trimmedQuery.isEmpty()
                ? Query.of(q -> q.matchAll(m -> m))
                : Query.of(q -> q.multiMatch(mm -> mm
                        .query(trimmedQuery)
                        .fields("title^3", "selftext")
                        .analyzer("english")
                ));

        Query scoredQuery = Query.of(q -> q.functionScore(fs -> fs
                .query(baseQuery)
                .scoreMode(FunctionScoreMode.Multiply)
                .boostMode(FunctionBoostMode.Multiply)
                .functions(
                        FunctionScore.of(f -> f.fieldValueFactor(fv -> fv
                                .field("score")
                                .modifier(FieldValueFactorModifier.Log2p)
                                .factor(1.0)
                                .missing(0.0)
                        )),
                        FunctionScore.of(f -> f.gauss(g -> g
                                .field("createdUtc")
                                .placement(p -> p
                                        .origin(JsonData.of(Instant.now().toString()))
                                        .scale(JsonData.of("7d"))
                                        .offset(JsonData.of("1d"))
                                        .decay(0.5)
                                )
                        ))
                )
        ));

        if (!normalizedSubs.isEmpty()) {
            List<FieldValue> termValues = normalizedSubs.stream()
                    .map(FieldValue::of)
                    .toList();
            queryBuilder.withQuery(q -> q.bool(b -> b
                    .must(scoredQuery)
                    .filter(f -> f.terms(t -> t
                            .field("subreddit")
                            .terms(tv -> tv.value(termValues))
                    ))
            ));
        } else {
            queryBuilder.withQuery(scoredQuery);
        }

        if ("top".equals(normalizedSort)) {
            queryBuilder.withSort(s -> s.field(f -> f.field("score").order(SortOrder.Desc)));
        } else if ("newest".equals(normalizedSort)) {
            queryBuilder.withSort(s -> s.field(f -> f.field("createdUtc").order(SortOrder.Desc)));
        }

        queryBuilder.withPageable(PageRequest.of(page, size));
        return queryBuilder.build();
    }

    /**
     * Autocomplete suggestions over indexed post titles using the {@code search_as_you_type} subfield.
     */
    public List<String> autocomplete(String prefix) {
        if (!StringUtils.hasText(prefix)) {
            return List.of();
        }
        String clean = prefix.trim();
        NativeQuery query = NativeQuery.builder()
                .withQuery(q -> q.multiMatch(mm -> mm
                        .query(clean)
                        .type(TextQueryType.BoolPrefix)
                        .fields("title.suggest", "title.suggest._2gram", "title.suggest._3gram")
                ))
                .withPageable(PageRequest.of(0, 15))
                .build();

        SearchHits<RedditPostDocument> searchHits = elasticsearchOperations.search(query, RedditPostDocument.class);
        return searchHits.stream()
                .map(SearchHit::getContent)
                .map(RedditPostDocument::getTitle)
                .filter(StringUtils::hasText)
                .distinct()
                .limit(10)
                .toList();
    }

    /**
     * Popular past search queries matching {@code prefix} from the in-memory prefix Trie.
     */
    public List<String> autocompleteQueries(String prefix) {
        return queryTrie.suggest(prefix, 5);
    }

    private static List<String> normalizeSubreddits(List<String> subreddits) {
        if (subreddits == null || subreddits.isEmpty()) {
            return List.of();
        }
        return subreddits.stream()
                .filter(StringUtils::hasText)
                .flatMap(s -> List.of(s.split(",")).stream())
                .map(s -> s.trim().toLowerCase(Locale.ROOT))
                .filter(s -> !s.isEmpty())
                .distinct()
                .toList();
    }
}
