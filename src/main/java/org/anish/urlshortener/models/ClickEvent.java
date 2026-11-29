package org.anish.urlshortener.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@Table(indexes = @Index(name = "idx_click_event_mapping_date", columnList = "url_mapping_id, clickDate"))
public class ClickEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Always stored in UTC; analytics queries convert to the viewer's time zone. */
    private LocalDateTime clickDate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "url_mapping_id")
    private UrlMapping urlMapping;

    /** Referring site's host, or "Direct". */
    @Column(length = 100)
    private String referrer;

    @Column(length = 20)
    private String device;

    @Column(length = 40)
    private String browser;

    @Column(length = 40)
    private String os;

    /** Crawlers and link-preview bots are stored but excluded from analytics. */
    @Column(nullable = false)
    private boolean bot;
}
