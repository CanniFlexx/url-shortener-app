package org.anish.urlshortener.repository;

import org.anish.urlshortener.models.UrlMapping;
import org.anish.urlshortener.models.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UrlMappingRepository extends JpaRepository<UrlMapping, Long> {
    UrlMapping findByShortUrl(String shortUrl);

    Optional<UrlMapping> findByShortUrlAndUser(String shortUrl, User user);

    boolean existsByShortUrl(String shortUrl);

    List<UrlMapping> findByUser(User user);

    /** Atomic increment in SQL, so concurrent clicks never overwrite each other. */
    @Modifying
    @Query("update UrlMapping m set m.clickCount = m.clickCount + 1 where m.id = :id")
    int incrementClickCount(@Param("id") Long id);
}
