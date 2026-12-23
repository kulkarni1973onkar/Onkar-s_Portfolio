package dev.onkar.portfolio.limit;

import java.time.Clock;
import java.time.LocalDate;

/**
 * Caps the estimated model tokens spent per UTC day across all visitors.
 * Held in memory, so a restart resets the day's count.
 */
public class TokenBudget {
    private final long dailyLimit;
    private final Clock clock;
    private LocalDate day;
    private long used;

    public TokenBudget(long dailyLimit, Clock clock) {
        this.dailyLimit = dailyLimit;
        this.clock = clock;
    }

    public synchronized boolean tryReserve(long tokens) {
        roll();
        if (used + tokens > dailyLimit) {
            return false;
        }
        used += tokens;
        return true;
    }

    /** Replaces an earlier estimate with the real usage once it is known. */
    public synchronized void settle(long reserved, long actual) {
        roll();
        used = Math.max(0, used - reserved + actual);
    }

    public synchronized boolean hasRoom() {
        roll();
        return used < dailyLimit;
    }

    private void roll() {
        LocalDate today = LocalDate.now(clock);
        if (!today.equals(day)) {
            day = today;
            used = 0;
        }
    }
}
