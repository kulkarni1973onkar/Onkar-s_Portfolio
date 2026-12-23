package dev.onkar.portfolio.chat;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record ChatRequest(
        @NotNull UUID sessionId,
        @NotBlank @Size(max = 800) String message,
        @Size(max = 6) List<@NotNull @Valid Turn> history) {

    public ChatRequest {
        history = history == null ? List.of() : history;
    }

    public record Turn(
            // Only visitor and assistant turns: a visitor cannot inject a system message.
            @NotNull @Pattern(regexp = "user|assistant") String role,
            @NotBlank @Size(max = 2000) String content) {
    }
}
