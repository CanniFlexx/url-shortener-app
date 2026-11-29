package org.anish.urlshortener.dtos;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Everything the analytics screen needs, for one user or one of their links, in one response. */
public record AnalyticsReport(
        int days,
        String timezone,
        LinkSummary link,
        Totals totals,
        List<DailyClicks> daily,
        List<LinkClicks> topLinks,
        Breakdowns breakdowns,
        List<RecentClick> recent) {

    public record LinkSummary(Long id, String shortUrl, String originalUrl, LocalDateTime createdDate) {
    }

    /** {@code previousClicks} covers the same number of days immediately before the range. */
    public record Totals(long clicks, long previousClicks, long allTimeClicks, long activeLinks) {
    }

    public record DailyClicks(LocalDate date, long clicks) {
    }

    public record LinkClicks(String shortUrl, String originalUrl, long clicks) {
    }

    public record NamedCount(String name, long clicks) {
    }

    public record Breakdowns(List<NamedCount> sources, List<NamedCount> devices,
                             List<NamedCount> browsers, List<NamedCount> os) {
    }

    public record RecentClick(Long id, String shortUrl, Instant at, String source, String device, String browser, String os) {
    }
}
