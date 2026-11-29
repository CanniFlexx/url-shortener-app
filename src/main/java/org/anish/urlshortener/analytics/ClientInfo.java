package org.anish.urlshortener.analytics;

/** What we can tell about a visitor from request headers alone. No IP addresses are stored. */
public record ClientInfo(String source, String device, String browser, String os, boolean bot) {
}
