package org.anish.urlshortener.controller;

import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.anish.urlshortener.service.ClickService;
import org.anish.urlshortener.service.ClickStreamService;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class RedirectController {

    private final ClickService clickService;
    private final ClickStreamService clickStreamService;

    /**
     * 302 (not 301) with no-store, so browsers come back through us on every visit
     * and every click is counted.
     */
    @GetMapping("/{shortUrl:[A-Za-z0-9]{8}}")
    public ResponseEntity<Void> redirect(@PathVariable String shortUrl, HttpServletRequest request) {
        return clickService.recordClick(shortUrl, request.getHeader(HttpHeaders.USER_AGENT), request.getHeader(HttpHeaders.REFERER))
                .map(result -> {
                    if (result.notification() != null) {
                        clickStreamService.publish(result.ownerId(), result.notification());
                    }
                    return ResponseEntity.status(HttpStatus.FOUND)
                            .header(HttpHeaders.LOCATION, result.originalUrl())
                            .cacheControl(CacheControl.noStore())
                            .<Void>build();
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
