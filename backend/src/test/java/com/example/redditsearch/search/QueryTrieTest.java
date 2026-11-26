package com.example.redditsearch.search;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class QueryTrieTest {

    @Test
    void ranksMatchingPrefixesByFrequencyThenAlphabetically() {
        QueryTrie trie = new QueryTrie();

        trie.record("Distributed Systems");
        trie.record("distributed   systems"); // same query normalized -> count 2
        trie.record("distributed tracing");
        trie.record("distributed tracing");
        trie.record("distributed tracing"); // count 3
        trie.record("distributed caching"); // count 1
        trie.record("x"); // ignored (too short)

        List<String> suggestions = trie.suggest("DIST", 5);
        assertEquals(
                List.of("distributed tracing", "distributed systems", "distributed caching"),
                suggestions
        );
        assertTrue(trie.suggest("unknown", 5).isEmpty());
    }
}
