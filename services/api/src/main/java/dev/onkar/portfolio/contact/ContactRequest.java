package dev.onkar.portfolio.contact;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ContactRequest(
        @NotBlank @Size(min = 2, max = 100) String name,
        @NotBlank @Size(max = 254) @Pattern(regexp = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$") String email,
        @NotBlank @Size(min = 2, max = 150) String subject,
        @NotBlank @Size(min = 10, max = 4000) String message,
        /* Honeypot: hidden from people, filled by bots. */
        String website) {

    public ContactRequest {
        name = strip(name);
        email = strip(email);
        subject = strip(subject);
        message = strip(message);
    }

    private static String strip(String value) {
        return value == null ? null : value.strip();
    }
}
