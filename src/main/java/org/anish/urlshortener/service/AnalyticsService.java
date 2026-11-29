package org.anish.urlshortener.service;

import lombok.RequiredArgsConstructor;
import org.anish.urlshortener.dtos.AnalyticsReport;
import org.anish.urlshortener.dtos.AnalyticsReport.*;
import org.anish.urlshortener.models.UrlMapping;
import org.anish.urlshortener.models.User;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.*;
import java.util.*;

/**
 * Click analytics computed in PostgreSQL at request time: no pre-aggregated tables, so
 * every response reflects clicks up to the moment it was asked for.
 */
@Service
@RequiredArgsConstructor
public class AnalyticsService {

    public static final Set<Integer> RANGES = Set.of(7, 30, 90);
    private static final int TOP_N = 5;
    private static final int RECENT_LIMIT = 15;

    /** Human clicks on this user's links, optionally narrowed to one link (:linkId = -1 means all). */
    private static final String SCOPE = """
             from click_event c
             join url_mapping m on m.id = c.url_mapping_id
            where m.user_id = :userId
              and (:linkId = -1 or m.id = :linkId)
              and c.bot = false
            """;

    private final NamedParameterJdbcTemplate jdbc;

    @Transactional(readOnly = true)
    public AnalyticsReport report(User user, UrlMapping link, int requestedDays, String timezone) {
        int days = RANGES.contains(requestedDays) ? requestedDays : 30;
        ZoneId zone = zoneOrUtc(timezone);
        LocalDate today = LocalDate.now(zone);
        LocalDate firstDay = today.minusDays(days - 1L);

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("userId", user.getId())
                .addValue("linkId", link == null ? -1L : link.getId())
                .addValue("from", utcTimestamp(firstDay, zone))
                .addValue("previousFrom", utcTimestamp(firstDay.minusDays(days), zone));

        return new AnalyticsReport(
                days,
                zone.getId(),
                link == null ? null : new LinkSummary(link.getId(), link.getShortUrl(), link.getOriginalUrl(), link.getCreatedDate()),
                totals(params),
                daily(params, firstDay, today, zone),
                link == null ? topLinks(params) : List.of(),
                breakdowns(params),
                recent(params));
    }

    private Totals totals(MapSqlParameterSource params) {
        Totals inRange = jdbc.queryForObject("""
                select count(*) filter (where c.click_date >= :from)            as clicks,
                       count(*) filter (where c.click_date <  :from)            as previous_clicks,
                       count(distinct m.id) filter (where c.click_date >= :from) as active_links
                """ + SCOPE + " and c.click_date >= :previousFrom",
                params,
                (rs, i) -> new Totals(rs.getLong("clicks"), rs.getLong("previous_clicks"), 0, rs.getLong("active_links")));

        Long allTime = jdbc.queryForObject("""
                select coalesce(sum(click_count), 0)
                  from url_mapping
                 where user_id = :userId and (:linkId = -1 or id = :linkId)
                """, params, Long.class);

        return new Totals(inRange.clicks(), inRange.previousClicks(), allTime == null ? 0 : allTime, inRange.activeLinks());
    }

    /**
     * One row per day in the viewer's time zone, with zero-click days filled in.
     * Postgres counts clicks in 15-minute UTC buckets; Java assigns each bucket to a local day.
     * Every real UTC offset is a multiple of 15 minutes, so day boundaries are exact (DST included),
     * and the database never has to recognise the zone name (some browsers report legacy aliases).
     */
    private List<DailyClicks> daily(MapSqlParameterSource params, LocalDate firstDay, LocalDate today, ZoneId zone) {
        Map<LocalDate, Long> counts = new HashMap<>();
        jdbc.query("""
                select date_bin('15 minutes', c.click_date, timestamp '2000-01-01') as bucket,
                       count(*) as clicks
                """ + SCOPE + " and c.click_date >= :from group by 1",
                params,
                rs -> {
                    LocalDate day = rs.getTimestamp("bucket").toLocalDateTime()
                            .atOffset(ZoneOffset.UTC).atZoneSameInstant(zone).toLocalDate();
                    counts.merge(day, rs.getLong("clicks"), Long::sum);
                });

        List<DailyClicks> series = new ArrayList<>();
        for (LocalDate day = firstDay; !day.isAfter(today); day = day.plusDays(1)) {
            series.add(new DailyClicks(day, counts.getOrDefault(day, 0L)));
        }
        return series;
    }

    private List<LinkClicks> topLinks(MapSqlParameterSource params) {
        return jdbc.query("""
                select m.short_url, m.original_url, count(*) as clicks
                """ + SCOPE + """
                 and c.click_date >= :from
                group by m.id, m.short_url, m.original_url
                order by clicks desc, m.id desc
                limit
                """ + " " + TOP_N,
                params,
                (rs, i) -> new LinkClicks(rs.getString("short_url"), rs.getString("original_url"), rs.getLong("clicks")));
    }

    /** All four breakdowns in a single pass over the click table, using GROUPING SETS. */
    private Breakdowns breakdowns(MapSqlParameterSource params) {
        Map<String, List<NamedCount>> byDimension = new HashMap<>();
        jdbc.query("""
                select case when grouping(c.referrer) = 0 then 'sources'
                            when grouping(c.device)   = 0 then 'devices'
                            when grouping(c.browser)  = 0 then 'browsers'
                            else 'os' end as dimension,
                       case when grouping(c.referrer) = 0 then c.referrer
                            when grouping(c.device)   = 0 then c.device
                            when grouping(c.browser)  = 0 then c.browser
                            else c.os end as name,
                       count(*) as clicks
                """ + SCOPE + """
                 and c.click_date >= :from
                group by grouping sets ((c.referrer), (c.device), (c.browser), (c.os))
                order by dimension, clicks desc, name
                """,
                params,
                rs -> {
                    String name = Objects.requireNonNullElse(rs.getString("name"), "Unknown");
                    byDimension.computeIfAbsent(rs.getString("dimension"), k -> new ArrayList<>())
                            .add(new NamedCount(name, rs.getLong("clicks")));
                });

        return new Breakdowns(
                foldTail(byDimension.get("sources")),
                foldTail(byDimension.get("devices")),
                foldTail(byDimension.get("browsers")),
                foldTail(byDimension.get("os")));
    }

    private List<RecentClick> recent(MapSqlParameterSource params) {
        return jdbc.query("""
                select c.id, m.short_url, c.click_date, c.referrer, c.device, c.browser, c.os
                """ + SCOPE + """
                order by c.click_date desc, c.id desc
                limit
                """ + " " + RECENT_LIMIT,
                params,
                (rs, i) -> new RecentClick(
                        rs.getLong("id"),
                        rs.getString("short_url"),
                        rs.getTimestamp("click_date").toLocalDateTime().toInstant(ZoneOffset.UTC),
                        rs.getString("referrer"), rs.getString("device"), rs.getString("browser"), rs.getString("os")));
    }

    /** Keeps the top entries and folds the long tail into a single "Other" row. */
    private static List<NamedCount> foldTail(List<NamedCount> rows) {
        if (rows == null) return List.of();
        if (rows.size() <= TOP_N + 1) return rows;
        List<NamedCount> result = new ArrayList<>(rows.subList(0, TOP_N));
        long rest = rows.subList(TOP_N, rows.size()).stream().mapToLong(NamedCount::clicks).sum();
        result.add(new NamedCount("Other", rest));
        return result;
    }

    private static final ZoneId UTC = ZoneId.of("UTC");

    private static ZoneId zoneOrUtc(String timezone) {
        try {
            return ZoneId.of(timezone);
        } catch (RuntimeException e) {
            return UTC;
        }
    }

    /** Start of {@code day} in {@code zone}, expressed as the UTC wall-clock time stored in click_date. */
    private static Timestamp utcTimestamp(LocalDate day, ZoneId zone) {
        return Timestamp.valueOf(day.atStartOfDay(zone).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime());
    }
}
