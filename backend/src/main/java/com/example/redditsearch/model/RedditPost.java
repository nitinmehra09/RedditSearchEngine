package com.example.redditsearch.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity
@Table(name = "reddit_posts")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RedditPost {

    @Id
    private String id; // Reddit's post ID (e.g., t3_abc123)

    private String subreddit;

    @Column(columnDefinition = "TEXT")
    private String title;

    @Column(columnDefinition = "TEXT")
    private String selftext;

    private String author;

    @Column(columnDefinition = "TEXT")
    private String url;

    @Column(columnDefinition = "TEXT")
    private String permalink;

    private Integer score;

    @Column(name = "num_comments")
    private Integer numComments;

    @Column(name = "created_utc")
    private Instant createdUtc;

    @Column(name = "ingested_at")
    private Instant ingestedAt;
}
