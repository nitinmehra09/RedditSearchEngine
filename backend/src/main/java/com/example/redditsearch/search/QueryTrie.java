package com.example.redditsearch.search;

import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.LongAdder;
import java.util.concurrent.locks.ReadWriteLock;
import java.util.concurrent.locks.ReentrantReadWriteLock;

/**
 * Thread-safe prefix Trie storing normalized past search queries ranked by search frequency
 * (implements Spec Section 7 Option B alongside Elasticsearch {@code search_as_you_type}).
 */
@Component
public class QueryTrie {

    private static final int MAX_QUERY_LENGTH = 120;

    private static final class Node {
        final Map<Character, Node> children = new ConcurrentHashMap<>();
        String canonicalQuery;
        final LongAdder frequency = new LongAdder();
    }

    private final Node root = new Node();
    private final ReadWriteLock lock = new ReentrantReadWriteLock();

    /**
     * Records a user search query, incrementing its frequency counter.
     */
    public void record(String rawQuery) {
        String normalized = normalize(rawQuery);
        if (normalized.length() < 2 || normalized.length() > MAX_QUERY_LENGTH) {
            return;
        }
        lock.writeLock().lock();
        try {
            Node current = root;
            for (int i = 0; i < normalized.length(); i++) {
                current = current.children.computeIfAbsent(normalized.charAt(i), k -> new Node());
            }
            current.canonicalQuery = normalized;
            current.frequency.increment();
        } finally {
            lock.writeLock().unlock();
        }
    }

    /**
     * Returns up to {@code limit} previously searched queries starting with {@code rawPrefix},
     * ordered by descending search frequency then alphabetically.
     */
    public List<String> suggest(String rawPrefix, int limit) {
        if (limit <= 0) {
            return List.of();
        }
        String prefix = normalize(rawPrefix);
        if (prefix.isEmpty()) {
            return List.of();
        }
        lock.readLock().lock();
        try {
            Node current = root;
            for (int i = 0; i < prefix.length(); i++) {
                current = current.children.get(prefix.charAt(i));
                if (current == null) {
                    return List.of();
                }
            }
            List<ScoredQuery> matches = new ArrayList<>();
            collect(current, matches);
            return matches.stream()
                    .sorted(Comparator.comparingLong(ScoredQuery::count).reversed()
                            .thenComparing(ScoredQuery::query))
                    .limit(limit)
                    .map(ScoredQuery::query)
                    .toList();
        } finally {
            lock.readLock().unlock();
        }
    }

    public void clear() {
        lock.writeLock().lock();
        try {
            root.children.clear();
        } finally {
            lock.writeLock().unlock();
        }
    }

    private void collect(Node node, List<ScoredQuery> out) {
        long count = node.frequency.sum();
        if (node.canonicalQuery != null && count > 0) {
            out.add(new ScoredQuery(node.canonicalQuery, count));
        }
        for (Node child : node.children.values()) {
            collect(child, out);
        }
    }

    static String normalize(String input) {
        if (!StringUtils.hasText(input)) {
            return "";
        }
        return input.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private record ScoredQuery(String query, long count) {
    }
}
