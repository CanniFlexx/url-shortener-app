package org.anish.urlshortener.analytics;

import java.time.Instant;

/** Pushed to the link owner's open dashboards the moment a click is recorded. */
public record ClickNotification(Long clickId, Long linkId, String shortUrl, Instant at,
                                String source, String device, String browser, String os) {
}
