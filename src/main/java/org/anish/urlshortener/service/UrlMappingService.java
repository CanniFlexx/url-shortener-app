package org.anish.urlshortener.service;

import lombok.AllArgsConstructor;
import org.anish.urlshortener.dtos.UrlMappingDTO;
import org.anish.urlshortener.models.UrlMapping;
import org.anish.urlshortener.models.User;
import org.anish.urlshortener.repository.UrlMappingRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.net.URI;
import java.security.SecureRandom;
import java.util.stream.Collectors;

@Service
@AllArgsConstructor
public class UrlMappingService {

    private static final String CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    private static final SecureRandom RANDOM = new SecureRandom();
    /** original_url is a default varchar(255) column. */
    private static final int MAX_URL_LENGTH = 255;

    private UrlMappingRepository urlMappingRepository;

    /** Returns an error message, or null when the URL is acceptable to shorten and redirect to. */
    public String validateOriginalUrl(String originalUrl) {
        if (originalUrl == null || originalUrl.isBlank()) return "originalUrl is required";
        if (originalUrl.length() > MAX_URL_LENGTH) return "URLs longer than " + MAX_URL_LENGTH + " characters aren't supported";
        try {
            URI uri = new URI(originalUrl);
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
            if (!scheme.equals("http") && !scheme.equals("https")) return "Only http and https URLs can be shortened";
            if (uri.getHost() == null || uri.getUserInfo() != null) return "That doesn't look like a valid web address";
        } catch (Exception e) {
            return "That doesn't look like a valid web address";
        }
        return null;
    }

    public UrlMappingDTO createShortUrl(String originalUrl, User user) {
        String shortUrl = generateShortUrl();
        UrlMapping urlMapping = new UrlMapping();
        urlMapping.setOriginalUrl(originalUrl);
        urlMapping.setShortUrl(shortUrl);
        urlMapping.setUser(user);
        urlMapping.setCreatedDate(LocalDateTime.now());
        UrlMapping savedUrlMapping = urlMappingRepository.save(urlMapping);
        return convertToDto(savedUrlMapping);
    } // This method creates a short URL for the given original URL and user.
    // It generates a short URL, creates a new UrlMapping entity, and saves it to the database.
    // It then converts the saved entity to a UrlMappingDTO object and returns it.

    private UrlMappingDTO convertToDto(UrlMapping urlMapping){
        UrlMappingDTO urlMappingDTO = new UrlMappingDTO();
        urlMappingDTO.setId(urlMapping.getId());
        urlMappingDTO.setOriginalUrl(urlMapping.getOriginalUrl());
        urlMappingDTO.setShortUrl(urlMapping.getShortUrl());
        urlMappingDTO.setClickCount(urlMapping.getClickCount());
        urlMappingDTO.setCreatedDate(urlMapping.getCreatedDate());
        urlMappingDTO.setUsername(urlMapping.getUser().getUsername());
        return urlMappingDTO;
    } // This method converts the UrlMapping entity to a UrlMappingDTO object.

    /** Random 8-character code (62^8 possibilities), retried on the rare collision. */
    private String generateShortUrl() {
        String code;
        do {
            StringBuilder shortUrl = new StringBuilder(8);
            for (int i = 0; i < 8; i++) {
                shortUrl.append(CHARACTERS.charAt(RANDOM.nextInt(CHARACTERS.length())));
            }
            code = shortUrl.toString();
        } while (urlMappingRepository.existsByShortUrl(code));
        return code;
    }

    public List<UrlMappingDTO> getUrlsByUser(User user) {
        List<UrlMapping> urlMappings = urlMappingRepository.findByUser(user);
        return urlMappings.stream().map(this::convertToDto).collect(Collectors.toList());
    } // This method returns a list of UrlMappingDTO objects for the given user.

}
