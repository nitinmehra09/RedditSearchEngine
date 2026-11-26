package com.example.redditsearch.search;

import co.elastic.clients.elasticsearch._types.query_dsl.FieldValueFactorModifier;
import co.elastic.clients.elasticsearch._types.query_dsl.FunctionScoreQuery;
import co.elastic.clients.elasticsearch._types.query_dsl.Query;
import com.example.redditsearch.model.RedditPostDocument;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.data.elasticsearch.client.elc.NativeQuery;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.SearchHits;

import java.util.List;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

class SearchServiceTest {

    @Test
    void usesLog2pModifierAndMultiSubredditTermsFilter() {
        ElasticsearchOperations ops = Mockito.mock(ElasticsearchOperations.class);
        SearchService service = new SearchService(ops, new QueryTrie());

        NativeQuery query = service.buildSearchQuery(
                "raft consensus", List.of("programming", "java"), "relevance", 0, 10);

        Query root = query.getQuery();
        assertTrue(root.isBool(), "Expected bool query when subreddit filters are present");
        assertEquals(1, root.bool().filter().size());
        assertTrue(root.bool().filter().get(0).isTerms());

        FunctionScoreQuery fs = root.bool().must().get(0).functionScore();
        assertEquals(FieldValueFactorModifier.Log2p, fs.functions().get(0).fieldValueFactor().modifier());
    }

    @Test
    void validatesPaginationAndSortArguments() {
        ElasticsearchOperations ops = Mockito.mock(ElasticsearchOperations.class);
        SearchService service = new SearchService(ops, new QueryTrie());

        assertThrows(IllegalArgumentException.class, () -> service.search("q", List.of(), "relevance", -1, 10));
        assertThrows(IllegalArgumentException.class, () -> service.search("q", List.of(), "relevance", 0, 0));
        assertThrows(IllegalArgumentException.class, () -> service.search("q", List.of(), "relevance", 0, 101));
        assertThrows(IllegalArgumentException.class, () -> service.search("q", List.of(), "controversial", 0, 10));
    }

    @Test
    void recordsPageZeroQueriesIntoTrieAndComputesTotalPages() {
        ElasticsearchOperations ops = Mockito.mock(ElasticsearchOperations.class);
        @SuppressWarnings("unchecked")
        SearchHits<RedditPostDocument> hits = Mockito.mock(SearchHits.class);
        when(hits.getTotalHits()).thenReturn(25L);
        when(hits.stream()).thenReturn(Stream.empty());
        when(ops.search(any(NativeQuery.class), eq(RedditPostDocument.class))).thenReturn(hits);

        QueryTrie trie = new QueryTrie();
        SearchService service = new SearchService(ops, trie);

        SearchResponse res = service.search("Spring Boot", List.of(), "top", 0, 10);
        assertEquals(3, res.getTotalPages());
        assertEquals(List.of("spring boot"), service.autocompleteQueries("spr"));
    }
}
