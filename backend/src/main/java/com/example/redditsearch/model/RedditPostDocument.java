package com.example.redditsearch.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.Id;
import org.springframework.data.elasticsearch.annotations.*;

import java.time.Instant;

@Document(indexName = "reddit_posts")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RedditPostDocument {

    @Id
    private String id;

    @Field(type = FieldType.Keyword)
    private String subreddit;

    @MultiField(
        mainField = @Field(type = FieldType.Text, analyzer = "english"),
        otherFields = {
            @InnerField(suffix = "suggest", type = FieldType.Search_As_You_Type)
        }
    )
    private String title;

    @Field(type = FieldType.Text, analyzer = "english")
    private String selftext;

    @Field(type = FieldType.Keyword)
    private String author;

    @Field(type = FieldType.Integer)
    private Integer score;

    @Field(type = FieldType.Integer)
    private Integer numComments;

    @Field(type = FieldType.Date, format = DateFormat.date_optional_time)
    private Instant createdUtc;

    @Field(type = FieldType.Keyword)
    private String permalink;
}
