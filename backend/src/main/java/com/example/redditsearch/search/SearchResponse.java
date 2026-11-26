package com.example.redditsearch.search;

import com.example.redditsearch.model.RedditPostDocument;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SearchResponse {
    private String query;
    private long totalHits;
    private int page;
    private int size;
    private int totalPages;
    private List<RedditPostDocument> results;
}
