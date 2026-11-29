package org.anish.urlshortener.controller;

import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.anish.urlshortener.dtos.AnalyticsReport;
import org.anish.urlshortener.models.User;
import org.anish.urlshortener.repository.UrlMappingRepository;
import org.anish.urlshortener.service.AnalyticsService;
import org.anish.urlshortener.service.ClickStreamService;
import org.anish.urlshortener.service.UserService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.security.Principal;

@RestController
@RequestMapping("/api/analytics")
@RequiredArgsConstructor
@PreAuthorize("hasRole('USER')")
public class AnalyticsController {

    private final AnalyticsService analyticsService;
    private final ClickStreamService clickStreamService;
    private final UserService userService;
    private final UrlMappingRepository urlMappingRepository;

    /** Analytics across all of the caller's links. {@code tz} is an IANA zone such as Asia/Kolkata. */
    @GetMapping("/summary")
    public AnalyticsReport summary(@RequestParam(defaultValue = "30") int days,
                                   @RequestParam(defaultValue = "UTC") String tz,
                                   Principal principal) {
        return analyticsService.report(userService.findByUsername(principal.getName()), null, days, tz);
    }

    /** Analytics for one link; 404 unless the caller owns it. */
    @GetMapping("/links/{shortUrl}")
    public ResponseEntity<AnalyticsReport> link(@PathVariable String shortUrl,
                                                @RequestParam(defaultValue = "30") int days,
                                                @RequestParam(defaultValue = "UTC") String tz,
                                                Principal principal) {
        User user = userService.findByUsername(principal.getName());
        return urlMappingRepository.findByShortUrlAndUser(shortUrl, user)
                .map(link -> ResponseEntity.ok(analyticsService.report(user, link, days, tz)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    /** Live click events (Server-Sent Events) for the caller's links. */
    @GetMapping(path = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(Principal principal, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-cache, no-transform");
        response.setHeader("X-Accel-Buffering", "no");
        return clickStreamService.subscribe(userService.findByUsername(principal.getName()).getId());
    }
}
