package com.vtaper;

import com.vtaper.exception.GlobalExceptionHandler.RateLimitExceededException;
import com.vtaper.service.RateLimitService;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RateLimitServiceTest {

    @Test
    void allowsRequestsWithinLimitAndBlocksOverflow() {
        RateLimitService limiter = new RateLimitService(2);
        assertThatCode(() -> limiter.checkAllowed("10.0.0.1")).doesNotThrowAnyException();
        assertThatCode(() -> limiter.checkAllowed("10.0.0.1")).doesNotThrowAnyException();
        assertThatThrownBy(() -> limiter.checkAllowed("10.0.0.1"))
                .isInstanceOf(RateLimitExceededException.class)
                .hasMessageContaining("2 req/min");
    }

    @Test
    void isolatesBucketsPerClientKey() {
        RateLimitService limiter = new RateLimitService(1);
        assertThatCode(() -> limiter.checkAllowed("client-a")).doesNotThrowAnyException();
        assertThatCode(() -> limiter.checkAllowed("client-b")).doesNotThrowAnyException();
        assertThatThrownBy(() -> limiter.checkAllowed("client-a"))
                .isInstanceOf(RateLimitExceededException.class);
    }
}
