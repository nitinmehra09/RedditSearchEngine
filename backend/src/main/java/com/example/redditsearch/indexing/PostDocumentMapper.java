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
        return RedditPostDocument.builder()
                .id(post.getId())
                .subreddit(post.getSubreddit())
                .title(post.getTitle())
                .selftext(post.getSelftext())
                .author(post.getAuthor())
                .score(post.getScore())
                .numComments(post.getNumComments())
                .createdUtc(post.getCreatedUtc())
                .permalink(post.getPermalink())
                .build();
    }
}
