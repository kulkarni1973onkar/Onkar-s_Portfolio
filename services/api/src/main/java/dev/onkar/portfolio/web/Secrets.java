package dev.onkar.portfolio.web;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

public final class Secrets {
    private Secrets() {
    }

    /** Constant-time comparison. A blank expected value never matches. */
    public static boolean matches(String expected, String actual) {
        return expected != null && !expected.isBlank() && actual != null
                && MessageDigest.isEqual(
                        expected.getBytes(StandardCharsets.UTF_8), actual.getBytes(StandardCharsets.UTF_8));
    }
}
