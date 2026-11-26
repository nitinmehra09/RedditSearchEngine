package com.example.redditsearch.indexing;

import com.example.redditsearch.model.RedditPost;
import com.example.redditsearch.model.RedditPostDocument;
import org.springframework.stereotype.Component;

@Component
public class PostDocumentMapper {
    public RedditPostDocument mapToDocument(RedditPost post) {
        if (post == null) {
            return null;
        }
        int safeScore = post.getScore() == null ? 0 : Math.max(0, post.getScore());
        int safeComments = post.getNumComments() == null ? 0 : Math.max(0, post.getNumComments());
        return RedditPostDocument.builder()
                .id(post.getId())
                .subreddit(post.getSubreddit() == null ? null : post.getSubreddit().toLowerCase())
                .title(post.getTitle())
                .selftext(post.getSelftext())
                .author(post.getAuthor())
                .score(safeScore)
                .numComments(safeComments)
                .createdUtc(post.getCreatedUtc())
                .permalink(post.getPermalink())
                .build();
    }
}
