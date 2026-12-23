package dev.onkar.portfolio.limit;

import java.time.Clock;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Fixed-window counter per key, held in memory. Suitable for a single instance. */
public class RateLimiter {
    private static final int CLEANUP_THRESHOLD = 10_000;

    private record Window(long resetAt, int count) {
    }

    private final Map<String, Window> windows = new ConcurrentHashMap<>();
    private final Clock clock;

    public RateLimiter(Clock clock) {
        this.clock = clock;
    }

    public boolean allow(String key, int limit, Duration window) {
        long now = clock.millis();
        if (windows.size() > CLEANUP_THRESHOLD) {
            windows.values().removeIf(entry -> entry.resetAt() <= now);
        }
        Window updated = windows.compute(key, (k, current) -> current == null || current.resetAt() <= now
                ? new Window(now + window.toMillis(), 1)
                : new Window(current.resetAt(), Math.min(current.count() + 1, limit + 1)));
        return updated.count() <= limit;
    }
}
