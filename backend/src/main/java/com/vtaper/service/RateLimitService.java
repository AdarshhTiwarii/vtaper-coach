package com.vtaper.service;

import com.vtaper.exception.GlobalExceptionHandler.RateLimitExceededException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Lightweight sliding-window per-client rate limiter protecting free-tier Gemini quota.
 */
@Service
public class RateLimitService {
    private final int maxPerMinute;
    private final Map<String, Deque<Long>> buckets = new ConcurrentHashMap<>();

    public RateLimitService(@Value("${vtaper.rate-limit.requests-per-minute:20}") int maxPerMinute) {
        this.maxPerMinute = maxPerMinute;
    }

    public void checkAllowed(String clientKey) {
        long now = Instant.now().toEpochMilli();
        long cutoff = now - 60_000L;
        Deque<Long> q = buckets.computeIfAbsent(clientKey == null ? "anon" : clientKey, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && q.peekFirst() < cutoff) {
                q.pollFirst();
            }
            if (q.size() >= maxPerMinute) {
                throw new RateLimitExceededException("Rate limit reached (" + maxPerMinute + " req/min). Please pause briefly.");
            }
            q.addLast(now);
        }
    }
}
