package org.anish.urlshortener.analytics;

import java.net.URI;
import java.util.Locale;
import java.util.regex.Pattern;

/** Lightweight User-Agent / Referer parsing. Good enough for dashboards, not for fingerprinting. */
public final class ClientInfoParser {

    private static final Pattern BOT = Pattern.compile(
            "bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|slack|skype"
                    + "|curl|wget|python|okhttp|go-http|http-client|httpclient|headless|lighthouse|monitor",
            Pattern.CASE_INSENSITIVE);

    private ClientInfoParser() {
    }

    public static ClientInfo parse(String userAgent, String referer) {
        String source = source(referer);
        if (userAgent == null || userAgent.isBlank()) {
            return new ClientInfo(source, "Unknown", "Unknown", "Unknown", true);
        }
        return new ClientInfo(source, device(userAgent), browser(userAgent), os(userAgent),
                BOT.matcher(userAgent).find());
    }

    static String source(String referer) {
        if (referer == null || referer.isBlank()) return "Direct";
        try {
            String host = URI.create(referer.trim()).getHost();
            if (host == null || host.isBlank()) return "Direct";
            host = host.toLowerCase(Locale.ROOT).replaceFirst("^www\\.", "");
            return host.length() > 100 ? host.substring(0, 100) : host;
        } catch (IllegalArgumentException e) {
            return "Direct";
        }
    }

    static String device(String ua) {
        if (ua.contains("iPad") || ua.contains("Tablet") || (ua.contains("Android") && !ua.contains("Mobile"))) {
            return "Tablet";
        }
        if (ua.contains("Mobi") || ua.contains("iPhone") || ua.contains("Android")) return "Mobile";
        return "Desktop";
    }

    static String browser(String ua) {
        if (ua.contains("Edg/") || ua.contains("EdgA/") || ua.contains("EdgiOS/")) return "Edge";
        if (ua.contains("OPR/") || ua.contains("Opera")) return "Opera";
        if (ua.contains("SamsungBrowser/")) return "Samsung Internet";
        if (ua.contains("Firefox/") || ua.contains("FxiOS/")) return "Firefox";
        if (ua.contains("CriOS/") || ua.contains("Chrome/")) return "Chrome";
        if (ua.contains("Safari/")) return "Safari";
        return "Other";
    }

    static String os(String ua) {
        if (ua.contains("Windows")) return "Windows";
        if (ua.contains("iPhone") || ua.contains("iPad") || ua.contains("iPod")) return "iOS";
        if (ua.contains("Android")) return "Android";
        if (ua.contains("CrOS")) return "ChromeOS";
        if (ua.contains("Mac OS X") || ua.contains("Macintosh")) return "macOS";
        if (ua.contains("Linux")) return "Linux";
        return "Other";
    }
}
