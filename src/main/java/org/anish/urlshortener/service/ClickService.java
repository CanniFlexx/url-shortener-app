package org.anish.urlshortener.service;

import lombok.RequiredArgsConstructor;
import org.anish.urlshortener.analytics.ClickNotification;
import org.anish.urlshortener.analytics.ClientInfo;
import org.anish.urlshortener.analytics.ClientInfoParser;
import org.anish.urlshortener.models.ClickEvent;
import org.anish.urlshortener.models.UrlMapping;
import org.anish.urlshortener.repository.ClickEventRepository;
import org.anish.urlshortener.repository.UrlMappingRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class ClickService {

    private final UrlMappingRepository urlMappingRepository;
    private final ClickEventRepository clickEventRepository;

    /** {@code notification} is null for bot traffic, which is stored but not counted. */
    public record ClickResult(String originalUrl, Long ownerId, ClickNotification notification) {
    }

    @Transactional
    public Optional<ClickResult> recordClick(String shortUrl, String userAgent, String referer) {
        UrlMapping mapping = urlMappingRepository.findByShortUrl(shortUrl);
        if (mapping == null) return Optional.empty();

        ClientInfo client = ClientInfoParser.parse(userAgent, referer);
        ClickEvent event = new ClickEvent();
        event.setUrlMapping(mapping);
        event.setClickDate(LocalDateTime.now(ZoneOffset.UTC));
        event.setReferrer(client.source());
        event.setDevice(client.device());
        event.setBrowser(client.browser());
        event.setOs(client.os());
        event.setBot(client.bot());
        clickEventRepository.save(event);

        Long ownerId = mapping.getUser().getId();
        if (client.bot()) return Optional.of(new ClickResult(mapping.getOriginalUrl(), ownerId, null));

        urlMappingRepository.incrementClickCount(mapping.getId());
        ClickNotification notification = new ClickNotification(event.getId(), mapping.getId(), mapping.getShortUrl(),
                event.getClickDate().toInstant(ZoneOffset.UTC), client.source(), client.device(),
                client.browser(), client.os());
        return Optional.of(new ClickResult(mapping.getOriginalUrl(), ownerId, notification));
    }
}
