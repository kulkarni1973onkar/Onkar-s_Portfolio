package dev.onkar.portfolio.analytics;

import java.util.UUID;

/** One answered (or failed) question, without its text. */
public record ChatEvent(
        UUID sessionId,
        String category,
        String project,
        boolean answered,
        boolean error,
        int latencyMs,
        Integer firstTokenMs,
        int inputTokens,
        int outputTokens) {
}
