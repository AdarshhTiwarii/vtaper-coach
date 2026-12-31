package com.vtaper.security;

import com.vtaper.config.AppConfig.SecurityProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;

/**
 * Stateless HMAC-SHA256 JWT token issuer/verifier used after Google OAuth2 sign-in.
 */
@Service
public class JwtService {
    private final SecretKey key;
    private final long expirationMinutes;

    public JwtService(SecurityProperties props) {
        String raw = props.jwtSecret() == null ? "" : props.jwtSecret();
        if (raw.length() < 32) {
            raw = (raw + "vtaper-default-dev-padding-key-0123456789").substring(0, 40);
        }
        this.key = Keys.hmacShaKeyFor(raw.getBytes(StandardCharsets.UTF_8));
        this.expirationMinutes = props.jwtExpirationMinutes() > 0 ? props.jwtExpirationMinutes() : 1440;
    }

    public String issueToken(String subjectEmail, String displayName) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(subjectEmail)
                .claim("name", displayName)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(expirationMinutes, ChronoUnit.MINUTES)))
                .signWith(key)
                .compact();
    }

    public Claims parseToken(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
