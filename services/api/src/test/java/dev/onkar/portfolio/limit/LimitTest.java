package dev.onkar.portfolio.limit;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class LimitTest {
    private static final class MovableClock extends Clock {
        Instant now = Instant.parse("2026-01-01T23:59:00Z");

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    private final MovableClock clock = new MovableClock();

    @Test
    void windowResetsAfterItExpires() {
        RateLimiter limiter = new RateLimiter(clock);
        assertThat(limiter.allow("a", 1, Duration.ofMinutes(1))).isTrue();
        assertThat(limiter.allow("a", 1, Duration.ofMinutes(1))).isFalse();
        assertThat(limiter.allow("b", 1, Duration.ofMinutes(1))).isTrue();
        clock.now = clock.now.plusSeconds(61);
        assertThat(limiter.allow("a", 1, Duration.ofMinutes(1))).isTrue();
    }

    @Test
    void budgetCapsTheDayAndSettlesRealUsage() {
        TokenBudget budget = new TokenBudget(100, clock);
        assertThat(budget.tryReserve(80)).isTrue();
        assertThat(budget.tryReserve(80)).isFalse();
        budget.settle(80, 10);
        assertThat(budget.tryReserve(80)).isTrue();
        assertThat(budget.tryReserve(20)).isFalse();
        clock.now = clock.now.plusSeconds(120); // next UTC day
        assertThat(budget.tryReserve(100)).isTrue();
    }
}
