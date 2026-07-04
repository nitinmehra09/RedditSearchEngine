package com.example.redditsearch.repository;

import com.example.redditsearch.model.RedditPost;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Repository
public interface RedditPostRepository extends JpaRepository<RedditPost, String> {

    @Modifying
    @Transactional
    @Query(value = "INSERT INTO reddit_posts (id, subreddit, title, selftext, author, url, permalink, score, num_comments, created_utc, ingested_at) " +
            "VALUES (:id, :subreddit, :title, :selftext, :author, :url, :permalink, :score, :numComments, :createdUtc, :ingestedAt) " +
            "ON CONFLICT (id) DO UPDATE SET " +
            "score = EXCLUDED.score, " +
            "num_comments = EXCLUDED.num_comments, " +
            "selftext = EXCLUDED.selftext, " +
            "title = EXCLUDED.title, " +
            "url = EXCLUDED.url, " +
            "permalink = EXCLUDED.permalink, " +
            "ingested_at = EXCLUDED.ingested_at", nativeQuery = true)
    void upsert(
            @Param("id") String id,
            @Param("subreddit") String subreddit,
            @Param("title") String title,
            @Param("selftext") String selftext,
            @Param("author") String author,
            @Param("url") String url,
            @Param("permalink") String permalink,
            @Param("score") Integer score,
            @Param("numComments") Integer numComments,
            @Param("createdUtc") Instant createdUtc,
            @Param("ingestedAt") Instant ingestedAt
    );

    @Transactional
    default void upsertAll(Iterable<RedditPost> posts) {
        for (RedditPost post : posts) {
            upsert(
                    post.getId(),
                    post.getSubreddit(),
                    post.getTitle(),
                    post.getSelftext(),
                    post.getAuthor(),
                    post.getUrl(),
                    post.getPermalink(),
                    post.getScore(),
                    post.getNumComments(),
                    post.getCreatedUtc(),
                    post.getIngestedAt()
            );
        }
    }
}

